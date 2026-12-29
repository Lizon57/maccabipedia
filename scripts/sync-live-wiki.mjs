// Brings what changed on the live wiki (T141), today player photos and squad photos. The wiki is only
// read; no picture is written to the disk.
//
//   pnpm sync-wiki check                          what is new, changed, gone, or waits for a choice,
//                                                 and the code of that plan
//   pnpm sync-wiki send --plan <code>             sends it, refused if the plan is another by now;
//                                                 stopped, it goes on with the same code
//   pnpm sync-wiki clean                          shows the bucket's pictures that no list names
//   pnpm sync-wiki clean --send [--count <n>]     deletes what was shown and is still unnamed
//
// What we hold is listed in `lib/player/photos.json` and `lib/season/squad-photos.json`; the names
// and choices made by hand are in `sync/choices.json`. Kinds of data: one module each, in `sync/`.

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
  removePicture,
  writeHeld,
  writeJson,
} from "./pictures.mjs";
import * as profiles from "./sync/profiles.mjs";
import * as squads from "./sync/squads.mjs";
import { createWiki, Stopped } from "./sync/wiki.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bucketOfR2 = { list: bucketObjects, put: putPicture, remove: removePicture };
/** Bucket failures in a row that stop a send. */
const TRIES = 3;
/** What `clean` showed, for `clean --send`. */
const SHOWN_FILE = path.join(os.tmpdir(), "mp-sync-wiki-clean.json");

/** The files the sync reads and writes, under `root`. */
export function filesOf(root) {
  const lib = path.join(root, "frontend", "src", "lib");
  return {
    photos: path.join(lib, "player", "photos.json"),
    squads: path.join(lib, "season", "squad-photos.json"),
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

/** Reads the wiki and the bucket's names, and gives what is lacking. It sends and writes nothing. */
export async function check({ wiki, bucket = bucketOfR2, root = REPO_ROOT }) {
  const files = filesOf(root);
  const choices = read(files.choices);
  const held = await bucket.list();
  const found = await profiles.findProfiles(wiki);
  return {
    profiles: profiles.planProfiles(found, {
      people: profiles.peopleByPage(root),
      list: read(files.photos),
      names: choices.names,
      photos: choices.photos,
      held,
    }),
    squads: squads.planSquads(await squads.findSquads(wiki), {
      ours: squads.seasonsOf(root),
      list: read(files.squads),
      choices: choices.squads,
      held,
    }),
  };
}

const toSend = (kind) => [...kind.new, ...kind.changed, ...kind.lacking];

/** A short code of what we are to hold: each picture's owner, name and sha1. A picture already sent
 * is part of it, so a half-sent plan has the code it had. */
export function planCode(plan) {
  const lines = [plan.profiles, plan.squads].flatMap((kind) =>
    [...toSend(kind), ...kind.unchanged].map(
      (item) => `${item.key ?? item.id} ${item.base} ${item.info.sha1}`,
    ),
  );
  return createHash("sha256").update(lines.sort().join("\n")).digest("hex").slice(0, 8);
}

const TYPES = [
  ["jpg", "image/jpeg", (b) => b.subarray(0, 3).toString("hex") === "ffd8ff"],
  ["png", "image/png", (b) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"],
  ["webp", "image/webp", (b) => `${b.subarray(0, 4)}${b.subarray(8, 12)}` === "RIFFWEBP"],
];
const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");

/** One picture from the wiki to the bucket; gives its name and size there. */
async function sendOne(item, { wiki, bucket, held, folder }) {
  const bytes = await wiki.download(item.info.url);
  if (digest("sha1", bytes) !== item.info.sha1) throw new Error("the download's sha1 differs");
  if (bytes.length > 20 * 1024 * 1024) throw new Error("over 20 MB");
  const found = TYPES.find(([, , is]) => is(bytes));
  if (!found) throw new Error("the file is not a picture");
  const [ending, type] = found;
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
  return { file, name, bytes: bytes.length };
}

/** The list of what the bucket holds, made again from the bucket itself; gives that listing. */
async function relist(bucket, file) {
  const objects = await bucket.list();
  writeHeld(new Map([...objects].map(([name, object]) => [name, object.bytes])), file);
  return objects;
}

/** Sends the pictures of the plan `code`, writing the lists after each, so a stopped run goes on. */
export async function send({
  wiki,
  code,
  bucket = bucketOfR2,
  root = REPO_ROOT,
  log = console.log,
}) {
  return alone(root, async () => {
    const files = filesOf(root);
    const held = await relist(bucket, files.held);
    const plan = await check({ wiki, bucket, root });
    if (code !== planCode(plan)) {
      throw new Error("the plan is not the one that was agreed to: run check and ask again");
    }
    try {
      return await sendPlan(plan, { wiki, bucket, held, files, log });
    } finally {
      // The first failure is the one to report, not a listing that fails after it.
      await relist(bucket, files.held).catch((error) => log(hidden(error.message)));
    }
  });
}

async function sendPlan(plan, { wiki, bucket, held, files, log }) {
  const kinds = [
    {
      list: files.photos,
      folder: profiles.FOLDER,
      entry: profiles.profileEntry,
      key: (item) => item.id,
      items: toSend(plan.profiles),
    },
    {
      list: files.squads,
      folder: squads.FOLDER,
      entry: squads.squadEntry,
      key: (item) => item.key,
      items: toSend(plan.squads),
    },
  ];
  const total = kinds.reduce((sum, kind) => sum + kind.items.length, 0);
  const failures = [];
  let done = 0;
  let refused = 0;
  for (const { list, folder, entry, key, items } of kinds) {
    for (const item of items) {
      try {
        const sent = await sendOne(item, { wiki, bucket, held, folder });
        const entries = read(list);
        entries[key(item)] = entry(item, sent.file);
        writeJson(
          list,
          Object.fromEntries(Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : 1))),
        );
        const sizes = new Map(Object.entries(read(files.held)));
        writeHeld(sizes.set(sent.name, sent.bytes), files.held);
        done += 1;
        refused = 0;
        log(`sent ${done}/${total} ${sent.name}`);
      } catch (error) {
        if (error instanceof Stopped) throw error;
        if (error.ofBucket && ++refused >= TRIES) throw error;
        failures.push({ wiki: item.wiki, why: hidden(error.message) });
        log(`failed ${item.wiki}: ${hidden(error.message)}`);
      }
    }
  }
  log(`${done} sent, ${failures.length} failed, of ${total}`);
  return { done, failures };
}

/** The pictures of the synced folders, and of the two before them (`players/photos`, `players/banner`),
 * that no list names. Without `send` they are only
 * shown, and written to `shownFile`; with it, those shown and still unnamed are deleted. A list that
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
    const photos = Object.values(read(files.photos));
    const seasons = read(files.squads);
    const named = new Set([
      ...photos.map(({ file }) => `${profiles.FOLDER}${file}`),
      ...Object.values(seasons).map(({ file }) => `${squads.FOLDER}${file}`),
    ]);
    const objects = await relist(bucket, files.held);
    const ours = /^(players\/(photos|banner|profiles)|seasons\/squads)\//;
    const unnamed = [...objects.keys()].filter((name) => ours.test(name) && !named.has(name));
    if (!really) {
      writeJson(shownFile, unnamed);
      for (const name of unnamed) log(`no list names ${name}`);
      log(`${unnamed.length} to delete, with --send`);
      return unnamed;
    }
    if (!existsSync(shownFile)) throw new Error("run clean first: --send deletes what it showed");
    const shown = new Set(read(shownFile));
    const doomed = unnamed.filter((name) => shown.has(name));
    const listed = photos.length + Object.keys(seasons).length;
    const empty = !photos.length || !Object.keys(seasons).length;
    const many = doomed.length > 20 && doomed.length > listed / 10;
    if (count === undefined ? empty || many : count !== doomed.length) {
      throw new Error(
        `not deleting ${doomed.length} pictures (${empty ? "a list is empty" : `${listed} are listed`}): if that is meant, add --count ${doomed.length}`,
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
  const { profiles: p, squads: s } = plan;
  const lines = [];
  const section = (title, items, line) => {
    if (items.length) lines.push("", `${title} (${items.length})`, ...items.map(line));
  };
  const size = (info) => `${info.width}x${info.height}`;
  const player = (i) => `  ${i.id ?? "-"}  ${i.sport}  ${i.page}  <- ${i.wiki}`;
  const named = (i) => `  ${i.id}  ${i.base}  ${i.page}  <- ${i.wiki}`;
  const squad = (i) => `  ${i.base}  <- ${i.wiki}  ${size(i.info)}`;
  const gone = (i) =>
    `  ${i.key ?? i.id}  ${i.file}${i.lost ? "  (the bucket lacks it too: broken on the site)" : ""}`;
  section("Players, new", p.new, named);
  section("Players, changed", p.changed, named);
  section("Players, listed but not in the bucket (sent again)", p.lacking, named);
  section("Players, gone from the wiki (ours stays)", p.gone, gone);
  section(
    "Players, two photos on the wiki, need a choice (not sent)",
    p.choose,
    (i) => `  ${i.id}  ${i.sport}  ${i.page}  <- ${i.wikis.join(" | ")}`,
  );
  section(
    "Players, no usable name: none in English, or it would meet another's (not sent)",
    p.unnamed,
    player,
  );
  section("Players, the named file is not on the wiki", p.missing, player);
  section("Players, cannot be sent", p.unusable, (i) => `${player(i)}  ${i.why}`);
  section("Players we do not have yet (wait for the next export)", p.unknown, player);
  section("Squads, new", s.new, squad);
  section("Squads, changed", s.changed, squad);
  section("Squads, listed but not in the bucket (sent again)", s.lacking, squad);
  section("Squads, gone from the wiki (ours stays)", s.gone, gone);
  section(
    "Squads, need a choice: no season of ours, or two files for one",
    s.choose,
    (i) => `  ${i.sport}  ${i.wiki}  ${size(i.info)}`,
  );
  section("Squads, cannot be sent", s.unusable, (i) => `  ${i.wiki}  ${i.why}`);
  const items = [...toSend(p), ...toSend(s)];
  const megabytes = items.reduce((sum, item) => sum + item.info.size, 0) / 1024 / 1024;
  const wide = toSend(p).filter((i) => i.info.width > i.info.height).length;
  lines.push(
    "",
    `players: ${p.new.length} new, ${p.changed.length} changed, ${p.lacking.length} lacking, ${p.gone.length} gone, ${p.choose.length} need a choice, ${p.unnamed.length} no usable name, ${p.missing.length} file missing, ${p.unknown.length} not ours yet, ${p.unchanged.length} unchanged, ${wide} of those to send are wide`,
    `squads: ${s.new.length} new, ${s.changed.length} changed, ${s.lacking.length} lacking, ${s.gone.length} gone, ${s.choose.length} need a choice, ${s.unchanged.length} unchanged`,
    `to send: ${items.length} pictures, ${megabytes.toFixed(0)} MB`,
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
  if (!["check", "send", "clean"].includes(command) || (command === "send" && !code)) {
    console.error(
      "usage: pnpm sync-wiki check | send --plan <code> | clean [--send] [--count <n>]",
    );
    return 2;
  }
  try {
    loadSettings(BUCKET_SETTINGS);
    if (command === "check") console.log(report(await check({ wiki: createWiki() })));
    else if (command === "send") {
      const { failures } = await send({ wiki: createWiki(), code });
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
