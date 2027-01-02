// Our pictures' outside storage (T53): a private R2 bucket, and the Worker that serves it.
//
//   pnpm pictures upload [--send] [--from <folder>]   what the bucket lacks; --send sends it
//   pnpm pictures get [<prefix>] [--from <folder>]    fills the folder from the bucket (a new computer)
//   pnpm pictures deploy                              sends the Worker and prints its address
//
// The folder is `pictures/` at the root (git-ignored), each file under its name in the bucket. It holds
// only what is on its way there: no copy is kept on the computer, `get` brings one back. The names
// the site may ask for are those of the lists (`listedNames`); one of no list is added by hand to
// `pictures-by-hand.json`.
//
// The account, keys, bucket and token are in ~/.maccabipedia/r2.env. This repo is public: none of them
// is ever written anywhere, so every error is printed through `hidden`.

import { createHash, createHmac } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { kind as collectibles } from "./sync/collectibles.mjs";
import { kind as library } from "./sync/library.mjs";
import { kind as profiles } from "./sync/profiles.mjs";
import { kind as squads } from "./sync/squads.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKER_FILE = path.join(REPO_ROOT, "scripts", "pictures-worker.mjs");
const WORKER_NAME = "pictures";
const LIB = path.join(REPO_ROOT, "frontend", "src", "lib");
const TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
/** What reading and writing the bucket needs; the API token is only for `deploy`. */
export const BUCKET_SETTINGS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
];
const SETTINGS = [...BUCKET_SETTINGS, "CF_API_TOKEN"];

export function loadSettings(needed = SETTINGS) {
  process.loadEnvFile(path.join(os.homedir(), ".maccabipedia", "r2.env"));
  const missing = needed.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`r2.env lacks ${missing.join(", ")}`);
}

/** `text` without any of the settings' values. */
export function hidden(text) {
  return SETTINGS.reduce(
    (out, name) => (process.env[name] ? out.replaceAll(process.env[name], `<${name}>`) : out),
    text,
  );
}

const sha1Of = (data) => createHash("sha1").update(data).digest("hex");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
/** RFC 3986, as AWS signs it: `encodeURIComponent` leaves `!'()*` alone. */
const encode = (text) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/** The headers of a request to R2's S3 API, signed (AWS Signature Version 4). */
export function signed({
  method,
  url,
  headers = {},
  body = "",
  keyId,
  secret,
  now = new Date(),
  region = "auto",
}) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const all = {
    ...headers,
    host: url.host,
    "x-amz-content-sha256": sha256(body),
    "x-amz-date": stamp,
  };
  const names = Object.keys(all)
    .map((name) => name.toLowerCase())
    .sort();
  const lower = Object.fromEntries(
    Object.entries(all).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const query = [...url.searchParams]
    .map(([name, value]) => `${encode(name)}=${encode(value)}`)
    .sort()
    .join("&");
  const canonical = [
    method,
    url.pathname,
    query,
    names.map((name) => `${name}:${String(lower[name]).trim()}\n`).join(""),
    names.join(";"),
    lower["x-amz-content-sha256"],
  ].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n");
  const key = [region, "s3", "aws4_request"].reduce(hmac, hmac(`AWS4${secret}`, day));
  delete all.host; // fetch sets it
  return {
    ...all,
    authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${hmac(key, toSign).toString("hex")}`,
  };
}

async function s3(method, key, { query = {}, headers = {}, body } = {}) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  const parts = [R2_BUCKET, ...(key ? key.split("/") : [])].map(encode);
  const url = new URL(`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${parts.join("/")}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  const response = await fetch(url, {
    method,
    body,
    headers: signed({
      method,
      url,
      headers,
      body,
      keyId: R2_ACCESS_KEY_ID,
      secret: R2_SECRET_ACCESS_KEY,
    }),
  });
  const answer = Buffer.from(await response.arrayBuffer());
  if (!response.ok) {
    const code = /<Code>([^<]*)<\/Code>/.exec(answer.toString())?.[1] ?? "";
    throw new Error(`R2 ${method} ${key || "(list)"}: ${response.status} ${code}`);
  }
  return answer;
}

/** Every object of the bucket: name to `{ bytes, md5 }`. */
export async function bucketObjects() {
  const found = new Map();
  let token;
  do {
    const query = { "list-type": "2", ...(token && { "continuation-token": token }) };
    const xml = String(await s3("GET", "", { query }));
    for (const [, entry] of xml.matchAll(/<Contents>(.*?)<\/Contents>/gs)) {
      const field = (name) => new RegExp(`<${name}>(.*?)</${name}>`, "s").exec(entry)?.[1] ?? "";
      const name = field("Key").replaceAll("&amp;", "&");
      found.set(name, {
        bytes: Number(field("Size")),
        md5: field("ETag").replace(/&quot;|"/g, ""),
      });
    }
    token = /<NextContinuationToken>(.*?)<\/NextContinuationToken>/.exec(xml)?.[1];
  } while (token);
  return found;
}

/** Stores one picture with its sha1, which the Worker reads. Without `replace` it never writes over
 * a name: only the sync replaces, and only a name in its own lists. */
export async function putPicture(name, body, { type, sha1, replace = false }) {
  const headers = { "content-type": type, "x-amz-meta-sha1": sha1 };
  if (!replace) headers["if-none-match"] = "*";
  await s3("PUT", name, { body, headers });
}

/** One picture's bytes. */
export async function readPicture(name) {
  return s3("GET", name);
}

/** Deletes one object: only `sync-wiki clean` does. */
export async function removePicture(name) {
  await s3("DELETE", name);
}

/** Every name in the bucket that a list of ours holds: the sync's lists, the song stills, and those
 * uploaded by hand. */
export function listedNames() {
  const read = (...file) => JSON.parse(readFileSync(path.join(LIB, ...file), "utf8"));
  return new Set([
    ...[profiles, squads, collectibles, library].flatMap((kind) =>
      Object.values(read(...kind.list.path)).flatMap(kind.filesOf),
    ),
    ...read("songs", "stills.json").map((id) => `songs/stills/${id}.jpg`),
    ...read("pictures-by-hand.json"),
  ]);
}

/** The pictures under `folder`, by the name each has in the bucket. */
function localPictures(folder) {
  if (!existsSync(folder)) return []; // no local copy is kept (T53)
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith(".") && entry.name !== "Thumbs.db")
    .map((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      const type = TYPES[path.extname(file).toLowerCase()];
      if (!type) throw new Error(`not a picture: ${file}`);
      return { name: path.relative(folder, file).replaceAll("\\", "/"), file, type };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Sends what the bucket lacks. It never deletes, and never writes over a name (D158). */
export async function upload({ folder, send }) {
  const local = localPictures(folder);
  const held = await bucketObjects();
  const changed = local.filter(({ name, file }) => {
    const there = held.get(name);
    return there && there.md5 !== createHash("md5").update(readFileSync(file)).digest("hex");
  });
  if (changed.length) {
    throw new Error(
      `the bucket holds other bytes under ${changed.map((p) => p.name).join(", ")}: use a new name`,
    );
  }
  const missing = local.filter(({ name }) => !held.has(name));
  const listed = listedNames();
  for (const { name, file, type } of missing) {
    const body = readFileSync(file);
    // With its sha1, which the Worker asks of a synced picture: so it survives a move of accounts.
    if (send) await putPicture(name, body, { type, sha1: sha1Of(body) });
    console.log(`${send ? "sent" : "missing"} ${name} (${body.length} bytes)`);
    if (!listed.has(name)) console.log(`in no list, add to pictures-by-hand.json: ${name}`);
  }
  console.log(
    `${local.length} here, ${held.size} in the bucket, ${missing.length} ${send ? "sent" : "to send"}`,
  );
}

/** A list of the repo, written beside itself and renamed over: never half a file. */
export function writeJson(file, value) {
  writeFileSync(`${file}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

/** Downloads what the folder lacks of the names under `prefix`. It never writes over a file. */
export async function get({ folder, prefix = "" }) {
  let fetched = 0;
  const names = [...(await bucketObjects()).keys()].filter((name) => name.startsWith(prefix));
  for (const name of names) {
    const file = path.resolve(folder, name);
    if (!file.startsWith(path.resolve(folder) + path.sep))
      throw new Error(`not a name for a file: ${name}`);
    if (existsSync(file)) continue;
    const bytes = await s3("GET", name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: "wx" });
    fetched += 1;
  }
  console.log(`${names.length} in the bucket${prefix && ` under ${prefix}`}, ${fetched} fetched`);
}

/** One call of Cloudflare's REST API, on this account. */
export async function api(route, { method = "GET", json, form } = {}) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.R2_ACCOUNT_ID}${route}`,
    {
      method,
      body: form ?? (json && JSON.stringify(json)),
      headers: {
        authorization: `Bearer ${process.env.CF_API_TOKEN}`,
        ...(json && { "content-type": "application/json" }),
      },
    },
  );
  const answer = await response.json().catch(() => ({}));
  if (!response.ok || !answer.success) {
    const errors = (answer.errors ?? []).map((e) => `${e.code} ${e.message}`).join("; ");
    throw new Error(`Cloudflare ${method} ${route}: ${response.status} ${errors}`);
  }
  return answer.result;
}

/** Sends the Worker with its two bindings and its cache, turns on its `workers.dev` address and
 * returns it. */
export async function deploy(source = readFileSync(WORKER_FILE, "utf8")) {
  const main = path.basename(WORKER_FILE);
  const metadata = {
    main_module: main,
    compatibility_date: "2026-12-28",
    bindings: [
      { type: "r2_bucket", name: "BUCKET", bucket_name: process.env.R2_BUCKET },
      { type: "images", name: "IMAGES" },
    ],
    cache_options: { enabled: true },
  };
  const form = new FormData();
  form.set("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.set(main, new Blob([source], { type: "application/javascript+module" }), main);
  await api(`/workers/scripts/${WORKER_NAME}`, { method: "PUT", form });
  await api(`/workers/scripts/${WORKER_NAME}/subdomain`, {
    method: "POST",
    json: { enabled: true, previews_enabled: false },
  });
  const { subdomain } = await api("/workers/subdomain");
  return `https://${WORKER_NAME}.${subdomain}.workers.dev`;
}

export async function main([command, ...options]) {
  const from = options.indexOf("--from");
  const folder = from < 0 ? path.join(REPO_ROOT, "pictures") : options[from + 1];
  try {
    if (!["upload", "get", "deploy"].includes(command) || !folder || folder.startsWith("--")) {
      console.error(
        "usage: pnpm pictures upload [--send] [--from <folder>] | get [<prefix>] [--from <folder>] | deploy",
      );
      return 2;
    }
    // Only the default folder may be missing (no local copy is kept); `get` makes the one it fills.
    if (command === "upload" && from >= 0 && !existsSync(folder)) {
      console.error(`no such folder: ${folder}`);
      return 1;
    }
    loadSettings();
    if (command === "upload") await upload({ folder, send: options.includes("--send") });
    else if (command === "get") {
      const prefix = options.find((o, i) => !o.startsWith("--") && options[i - 1] !== "--from");
      await get({ folder, prefix });
    } else console.log(await deploy());
    return 0;
  } catch (error) {
    console.error(hidden(`${error.message}${error.cause ? ` (${error.cause.message})` : ""}`));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
