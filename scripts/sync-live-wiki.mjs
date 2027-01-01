// Brings what changed on the live wiki (T141): player photos, squad photos, the pictures of tickets,
// season cards (T181) and posters (T193), and the library's covers (T194). The wiki is only read; no
// picture is written to the disk.
//
//   pnpm sync-wiki check                          what is new, changed, gone, or waits for a choice,
//                                                 and the code of that plan
//   pnpm sync-wiki send --plan <code>             sends it, refused if the plan is another by now;
//                                                 stopped, it goes on with the same code
//   --kind <profiles|squads|collectibles|library> check or send one kind; its code is its own
//   send --kind <name> --ids <a,b>                sends only those of the plan
//   pnpm sync-wiki clean                          shows the bucket's pictures that no list names
//   pnpm sync-wiki clean --send [--count <n>]     deletes what was shown and is still unnamed
//
// Kinds of data: one module each, in `sync/`, with the list of what we hold of it in `lib/`; the
// names and choices made by hand are in `sync/choices.json`.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { takeLock } from "./gate.mjs";
import {
  BUCKET_SETTINGS,
  bucketObjects,
  hidden,
  loadSettings,
  putPicture,
  readPicture,
  removePicture,
  writeHeld,
  writeJson,
} from "./pictures.mjs";
import * as collectibles from "./sync/collectibles.mjs";
import * as library from "./sync/library.mjs";
import { digest, typeOf } from "./sync/picture-bytes.mjs";
import * as profiles from "./sync/profiles.mjs";
import * as squads from "./sync/squads.mjs";
import { createWiki, Stopped } from "./sync/wiki.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bucketOfR2 = {
  list: bucketObjects,
  read: readPicture,
  put: putPicture,
  remove: removePicture,
};
/** A new kind is its module and its place here. */
const KINDS = [profiles.kind, squads.kind, collectibles.kind, library.kind];
/** Bucket failures in a row that stop a send. */
const TRIES = 3;
/** What `clean` showed, for `clean --send`. */
const SHOWN_FILE = path.join(os.tmpdir(), "mp-sync-wiki-clean.json");

/** The files the sync reads and writes, under `root`. */
export function filesOf(root) {
  const lib = path.join(root, "frontend", "src", "lib");
  return {
    ...Object.fromEntries(KINDS.map(({ list }) => [list.key, path.join(lib, ...list.path)])),
    held: path.join(lib, "pictures-held.json"),
    choices: path.join(root, "scripts", "sync", "choices.json"),
  };
}

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

/** One `send` or `clean` at a time; the lock of a process that died is taken over. */
async function alone(root, run) {
  const file = path.join(root, ".gate", "sync.lock");
  mkdirSync(path.dirname(file), { recursive: true });
  const holder = takeLock(file);
  if (holder !== null) {
    throw new Error(
      `another send or clean runs (PID ${holder}). Wait for it. If that process is no sync (the system reuses IDs), delete ${file}.`,
    );
  }
  try {
    return await run();
  } finally {
    rmSync(file, { force: true });
  }
}

/** Reads the wiki and the bucket's names, and gives what is lacking, of one kind when `only` names
 * it. It sends and writes nothing. */
export async function check({ wiki, bucket = bucketOfR2, root = REPO_ROOT, only }) {
  const files = filesOf(root);
  const choices = read(files.choices);
  const held = await bucket.list();
  const plan = {};
  for (const kind of KINDS.filter(({ name }) => only === undefined || name === only)) {
    const found = await kind.find(wiki, root);
    const list = read(files[kind.list.key]);
    plan[kind.name] = kind.plan(found, { root, list, choices, held });
  }
  return plan;
}

const toSend = (part) => [...part.new, ...part.changed, ...part.lacking];
/** The kinds a plan was made of. */
const kindsOf = (plan) => KINDS.filter((kind) => plan[kind.name]);

/** A short code of what we are to hold: each picture's owner, name and sha1. A picture already sent
 * is part of it, so a half-sent plan has the code it had. */
export function planCode(plan) {
  const lines = kindsOf(plan).flatMap((kind) =>
    [...toSend(plan[kind.name]), ...plan[kind.name].unchanged].map(
      (item) => `${kind.key(item)} ${item.base} ${item.info.sha1}`,
    ),
  );
  return createHash("sha256").update(lines.sort().join("\n")).digest("hex").slice(0, 8);
}

/** One picture from the wiki to the bucket, as stored there; for a kind with no sender of its own. */
async function sendOne(item, { wiki, bucket, held, folder }) {
  const bytes = await wiki.download(item.info.url);
  if (digest("sha1", bytes) !== item.info.sha1) throw new Error("the download's sha1 differs");
  if (bytes.length > 20 * 1024 * 1024) throw new Error("over 20 MB");
  const { ending, type } = typeOf(bytes);
  const file = `${item.base}.${ending}`;
  const name = `${folder}${file}`;
  // Already there with these bytes (a run stopped before its list was written): sent once only.
  if (held.get(name)?.md5 !== digest("md5", bytes)) {
    // Only a name of our lists is ever written over, with whichever ending it had before.
    const replace = Boolean(item.entry);
    if (held.has(name) && !replace) throw new Error(`the bucket holds another picture as ${name}`);
    try {
      await bucket.put(name, bytes, { type, sha1: item.info.sha1, replace });
    } catch (error) {
      throw Object.assign(error, { ofBucket: true });
    }
  }
  return { file, stored: [{ name, bytes: bytes.length }] };
}

/** The list of what the bucket holds, made again from the bucket itself; gives that listing. */
async function relist(bucket, file) {
  const objects = await bucket.list();
  writeHeld(new Map([...objects].map(([name, object]) => [name, object.bytes])), file);
  return objects;
}

/** Sends the pictures of the plan `code`, writing the lists as it goes, so a stopped run goes on.
 * `only`: one kind, whose own code `code` then is. `ids`: only those of the plan. */
export async function send({
  wiki,
  code,
  only,
  ids,
  bucket = bucketOfR2,
  root = REPO_ROOT,
  log = console.log,
}) {
  return alone(root, async () => {
    const files = filesOf(root);
    const held = await relist(bucket, files.held);
    const plan = await check({ wiki, bucket, root, only });
    if (code !== planCode(plan)) {
      throw new Error("the plan is not the one that was agreed to: run check and ask again");
    }
    try {
      return await sendPlan(plan, { wiki, bucket, held, files, log, ids });
    } finally {
      // The first failure is the one to report, not a listing that fails after it.
      await relist(bucket, files.held).catch((error) => log(hidden(error.message)));
    }
  });
}

/** Adds the entries and the sizes of what was just sent to the two lists. */
function writeLists(files, list, entries, stored) {
  if (!entries.size) return;
  const all = { ...read(list), ...Object.fromEntries(entries) };
  writeJson(list, Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))));
  const sizes = new Map(Object.entries(read(files.held)));
  for (const { name, bytes } of stored) sizes.set(name, bytes);
  writeHeld(sizes, files.held);
  entries.clear();
  stored.length = 0;
}

async function sendPlan(plan, { wiki, bucket, held, files, log, ids }) {
  const chosen = ids && new Set(ids);
  const kinds = kindsOf(plan).map((kind) => {
    const waiting = toSend(plan[kind.name]);
    const items = chosen ? waiting.filter((i) => chosen.delete(String(kind.key(i)))) : waiting;
    return { kind, items, waiting: waiting.length };
  });
  if (chosen?.size) log(`not waiting to be sent: ${[...chosen].join(", ")}`);
  const total = kinds.reduce((sum, { items }) => sum + items.length, 0);
  const failures = [];
  const started = Date.now();
  let done = 0;
  let refused = 0;
  let sentBytes = 0;
  for (const { kind, items } of kinds) {
    const list = files[kind.list.key];
    const folder = kind.folders[0];
    const sendItem =
      kind.sender?.({ items, wiki, bucket, held }) ??
      ((item) => sendOne(item, { wiki, bucket, held, folder }));
    const entries = new Map();
    const stored = [];
    try {
      for (const item of items) {
        try {
          const sent = await sendItem(item);
          entries.set(String(kind.key(item)), kind.entry(item, sent.file, sent));
          stored.push(...sent.stored);
          sentBytes += sent.stored.reduce((sum, { bytes }) => sum + bytes, 0);
          if (entries.size >= (kind.every ?? 1)) writeLists(files, list, entries, stored);
          done += 1;
          refused = 0;
          log(`sent ${done}/${total} ${folder}${sent.file}`);
        } catch (error) {
          if (error instanceof Stopped) throw error;
          if (error.ofBucket && ++refused >= TRIES) throw error;
          failures.push({ wiki: item.wiki, why: hidden(error.message) });
          log(`failed ${item.wiki}: ${hidden(error.message)}`);
        }
      }
    } finally {
      writeLists(files, list, entries, stored);
    }
  }
  log(`${done} sent, ${failures.length} failed, of ${total}`);
  if (done) {
    const seconds = (Date.now() - started) / 1000 / done;
    const left = kinds.reduce((sum, { waiting }) => sum + waiting, 0) - done;
    log(
      `${seconds.toFixed(1)} s and ${(sentBytes / done / 1024 / 1024).toFixed(2)} MB a picture; ${left} left, about ${Math.ceil((left * seconds) / 60)} min`,
    );
  }
  return { done, failures };
}

/** The pictures of the synced folders that no list names. Without `send` they are only shown, and
 * written to `shownFile`; with it, those shown and still unnamed are deleted. A list that
 * lost entries would name too few, so then `count` must say the exact number. */
export async function clean({
  bucket = bucketOfR2,
  root = REPO_ROOT,
  send: really = false,
  count,
  shownFile = SHOWN_FILE,
  log = console.log,
}) {
  return alone(root, async () => {
    const files = filesOf(root);
    const lists = KINDS.map((kind) => Object.values(read(files[kind.list.key])));
    const named = new Set(KINDS.flatMap((kind, i) => lists[i].flatMap(kind.filesOf)));
    const objects = await relist(bucket, files.held);
    const folders = KINDS.flatMap((kind) => kind.folders);
    const unnamed = [...objects.keys()].filter(
      (name) => folders.some((folder) => name.startsWith(folder)) && !named.has(name),
    );
    if (!really) {
      writeJson(shownFile, unnamed);
      for (const name of unnamed) log(`no list names ${name}`);
      log(`${unnamed.length} to delete, with --send`);
      return unnamed;
    }
    if (!existsSync(shownFile)) throw new Error("run clean first: --send deletes what it showed");
    const shown = new Set(read(shownFile));
    const doomed = unnamed.filter((name) => shown.has(name));
    // Each kind against its own list: a long list must not hide a cut short one.
    const wrong = KINDS.flatMap((kind, i) => {
      const listed = lists[i].length;
      const own = doomed.filter((name) => kind.folders.some((f) => name.startsWith(f))).length;
      if (!listed) return [`a list is empty: ${kind.name}`];
      return own > 20 && own > listed / 10
        ? [`${own} of ${kind.name}, and ${listed} are listed`]
        : [];
    });
    if (count === undefined ? wrong.length : count !== doomed.length) {
      const why = wrong.length ? ` (${wrong.join("; ")})` : "";
      throw new Error(
        `not deleting ${doomed.length} pictures${why}: if that is meant, add --count ${doomed.length}`,
      );
    }
    for (const name of doomed) {
      await bucket.remove(name);
      log(`deleted ${name}`);
    }
    await relist(bucket, files.held);
    rmSync(shownFile);
    log(`${doomed.length} deleted`);
    return doomed;
  });
}

/** The answer of `check` for a reader: every list, then the counts. */
export function report(plan) {
  const kinds = kindsOf(plan);
  const lines = [];
  for (const kind of kinds) {
    for (const [key, title, line] of kind.sections) {
      const items = plan[kind.name][key];
      if (items.length) lines.push("", `${title} (${items.length})`, ...items.map(line));
    }
  }
  const items = kinds.flatMap((kind) => toSend(plan[kind.name]));
  const bytes = kinds.reduce(
    (sum, kind) =>
      toSend(plan[kind.name]).reduce(
        (total, item) => total + (kind.bytes?.(item) ?? item.info.size),
        sum,
      ),
    0,
  );
  lines.push(
    "",
    ...kinds.map((kind) => kind.summary(plan[kind.name], toSend(plan[kind.name]))),
    `to send: ${items.length} pictures, ${(bytes / 1024 / 1024).toFixed(0)} MB`,
    `plan: ${planCode(plan)}`,
  );
  return lines.join("\n");
}

/** The value after `flag`, or undefined. */
const after = (options, flag) =>
  options.includes(flag) ? options[options.indexOf(flag) + 1] : undefined;

export async function main([command, ...options]) {
  const code = after(options, "--plan");
  const count = after(options, "--count");
  const only = after(options, "--kind");
  const ids = after(options, "--ids")?.split(",");
  if (command === "clean" && options.includes("--kind")) {
    console.error("clean takes no --kind: it goes over every kind. Nothing was done.");
    return 2;
  }
  const wrong =
    !["check", "send", "clean"].includes(command) ||
    (command === "send" && !code) ||
    (options.includes("--kind") && !KINDS.some((kind) => kind.name === only)) ||
    (options.includes("--ids") && !(command === "send" && only && ids));
  if (wrong) {
    console.error(
      `usage: pnpm sync-wiki check [--kind <k>] | send --plan <code> [--kind <k> [--ids <a,b>]] | clean [--send] [--count <n>]; kinds: ${KINDS.map((kind) => kind.name).join(", ")}`,
    );
    return 2;
  }
  try {
    loadSettings(BUCKET_SETTINGS);
    if (command === "check") console.log(report(await check({ wiki: createWiki(), only })));
    else if (command === "send") {
      const { failures } = await send({ wiki: createWiki(), code, only, ids });
      return failures.length ? 1 : 0;
    } else {
      await clean({
        send: options.includes("--send"),
        count: count === undefined ? undefined : Number(count),
      });
    }
    return 0;
  } catch (error) {
    console.error(hidden(`${error.message}${error.cause ? ` (${error.cause.message})` : ""}`));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
