// Fetches the small picture of each song's first YouTube video into `pictures/songs/stills/` (T50).
// Run by hand after an export, never by CI or a build:
//
//   node scripts/song-stills.mjs [--data-dir <folder with static/>]
//
// It reads `data/static/*/songs.json`, skips the pictures we hold (those `stills.json` lists), drops
// from the list and the folder the ones no song uses (never from the bucket),
// asks YouTube for the ready 320x180 picture one at a time (a generic User-Agent, no personal
// details), and writes `src/lib/songs/stills.json`, the list of the IDs we hold: a song card whose
// ID is not in the list shows the treble clef, so a new song is never a broken picture. A 404, a
// grey stand-in or any other size counts as no picture. No image library: the size is read from the
// JPEG's own header. Videos with the very same picture share one file: `same-stills.json` (by hand)
// says which, and the script lists identical files it does not know yet. New pictures then go to
// outside storage: `pnpm pictures upload --send`, from the root (T53). First, `pnpm pictures get
// songs/stills/` brings back the ones we hold: a new still is compared with each.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const FRONTEND = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STILLS_DIR = path.join(FRONTEND, "..", "pictures", "songs", "stills");
const LIST_FILE = path.join(FRONTEND, "src", "lib", "songs", "stills.json");
const SAME_FILE = path.join(FRONTEND, "src", "lib", "songs", "same-stills.json");
const SPORTS = ["football", "basketball", "volleyball"];
const USER_AGENT = "maccabipedia-new-site-exporter/0.1";
export const WIDTH = 320;
export const HEIGHT = 180;
/** A picture this small is YouTube's grey "missing" stand-in, not a still (real ones are 5 KB+). */
export const MIN_BYTES = 2000;

/** The first video's YouTube ID of each song row, once each, in order; none for a song whose first
 * video is on another site or that has none. */
export function stillIds(rows) {
  const ids = new Set();
  for (const row of rows) {
    const video = row.videos[0];
    if (video?.site === "youtube" && typeof video.youtube_id === "string")
      ids.add(video.youtube_id);
  }
  return [...ids];
}

/** The pictures to hold for these videos: one for all the videos that share it, none for a video
 * whose picture is not shown (null). */
export function picturesOf(ids, same) {
  return [...new Set(ids.map((id) => (id in same ? same[id] : id)))].filter((id) => id !== null);
}

/** The width and height written in a JPEG's header, or null when the bytes are no JPEG. */
export function jpegSize(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    // The start-of-frame markers (not the restart and table ones in between) hold the size.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return {
        width: (bytes[at + 7] << 8) | bytes[at + 8],
        height: (bytes[at + 5] << 8) | bytes[at + 6],
      };
    }
    at += 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
  }
  return null;
}

/** True when these bytes are a real still of the size we keep. */
export function isStill(bytes) {
  const size = jpegSize(bytes);
  return (
    size !== null && size.width === WIDTH && size.height === HEIGHT && bytes.length >= MIN_BYTES
  );
}

/** The listed stills that `dir` lacks. */
export function notInFolder(ids, dir) {
  return ids.filter((id) => !existsSync(path.join(dir, `${id}.jpg`)));
}

async function fetchStill(id) {
  const response = await fetch(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!response.ok) return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  return isStill(bytes) ? bytes : null;
}

async function main() {
  const flag = process.argv.indexOf("--data-dir");
  const data = flag > 0 ? path.resolve(process.argv[flag + 1]) : path.join(FRONTEND, "..", "data");
  const rows = SPORTS.flatMap((sport) =>
    JSON.parse(readFileSync(path.join(data, "static", sport, "songs.json"), "utf8")),
  );
  const videos = stillIds(rows);
  const wanted = picturesOf(videos, JSON.parse(readFileSync(SAME_FILE, "utf8")));
  mkdirSync(STILLS_DIR, { recursive: true });
  // The list, not the folder: on a new computer the folder is empty, and we hold them all the same.
  const held = new Set(JSON.parse(readFileSync(LIST_FILE, "utf8")));
  // All of them must be here all the same: a new still is compared with every one we hold.
  const lacking = notInFolder([...held], STILLS_DIR);
  if (lacking.length > 0) {
    console.error(
      `${lacking.length} listed stills are not in ${STILLS_DIR}: run \`pnpm pictures get songs/stills/\` first`,
    );
    process.exitCode = 1;
    return;
  }
  let fetched = 0;
  const missing = [];
  for (const id of wanted) {
    if (held.has(id)) continue;
    let bytes = null;
    try {
      bytes = await fetchStill(id);
    } catch (error) {
      console.error(`${id}: ${error.message}`);
    }
    if (bytes === null) {
      missing.push(id);
      continue;
    }
    writeFileSync(path.join(STILLS_DIR, `${id}.jpg`), bytes);
    held.add(id);
    fetched += 1;
  }
  let removed = 0;
  for (const id of held) {
    if (wanted.includes(id)) continue;
    rmSync(path.join(STILLS_DIR, `${id}.jpg`), { force: true });
    held.delete(id);
    removed += 1;
  }
  const list = [...held].sort();
  writeFileSync(LIST_FILE, `${JSON.stringify(list, null, 2)}\n`);
  console.log(
    `${videos.length} videos, ${wanted.length} pictures: ${fetched} fetched, ${wanted.length - fetched - missing.length} already held, ` +
      `${missing.length} with no picture, ${removed} unused removed; ${list.length} listed in ${path.relative(FRONTEND, LIST_FILE)}`,
  );
  if (fetched > 0)
    console.log("now send them, or the site shows broken pictures: pnpm pictures upload --send");
  if (missing.length > 0) console.log(`no picture: ${missing.join(" ")}`);
  const byBytes = new Map();
  for (const id of list) {
    const hash = createHash("sha256")
      .update(readFileSync(path.join(STILLS_DIR, `${id}.jpg`)))
      .digest("hex");
    byBytes.set(hash, [...(byBytes.get(hash) ?? []), id]);
  }
  for (const ids of byBytes.values())
    if (ids.length > 1) console.log(`identical, add to same-stills.json: ${ids.join(" ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
