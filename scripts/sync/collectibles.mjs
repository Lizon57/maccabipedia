// A picture of an item in two sizes: never over 500 KB, and a small copy 640 px wide. What is smaller
// than the wiki's file the wiki itself makes. `sizedKind` makes a kind of them: its folder, its list
// and its items. A list is an item's key to `{ file, width, height }` of the stored picture. A name
// holds the start of the wiki file's sha1, so a changed picture gets a new name (D158) and the old
// one stays until `clean`.
//
// The first kind is this module's: tickets, season cards (T181) and posters (T193), listed in
// `lib/collectibles/pictures.json` by the wiki's page ID of the item's first file.
import { readFileSync } from "node:fs";
import path from "node:path";
import { digest, isWhole, pixelsOf, typeOf } from "./picture-bytes.mjs";
import { clean } from "./wiki.mjs";

export const FOLDER = "collectibles/";
const SMALL = "small/";
/** No stored picture is heavier (the owner). */
export const LIMIT = 500_000;
export const SMALL_WIDTH = 640;
/** The widths asked of the wiki for a file over the limit, widest first. */
const STEPS = [2000, 1600, 1280, 1000, SMALL_WIDTH, 480];
const KINDS = new Set(["ticket", "season_card", "poster"]);
const ENDINGS = { "image/jpeg": "jpg", "image/png": "png" };
/** Addresses of copies asked in one request. */
const AT_ONCE = 50;

/** Every ticket, season card and poster of our data, by the page ID of its first file: one picture an
 * item. */
export function itemsOf(root) {
  const found = new Map();
  for (const sport of ["football", "basketball", "volleyball"]) {
    const file = path.join(root, "data", "static", sport, "items.json");
    for (const { kind, files } of JSON.parse(readFileSync(file, "utf8"))) {
      if (!KINDS.has(kind) || !files.length) continue;
      const [{ wiki_page_id: key, wiki_page_name: page }] = files;
      const wiki = clean(page).replace(/^(file|קובץ)\s*:\s*/i, "");
      found.set(key, { key, sport, type: kind, wiki });
    }
  }
  return [...found.values()];
}

/** An entry's files in the bucket: a picture no wider than the small copy is both. */
export function filesOfEntry({ file, width }, folder = FOLDER) {
  const large = `${folder}${file}`;
  return width > SMALL_WIDTH ? [large, `${folder}${SMALL}${file}`] : [large];
}

/** The page ID of an item's file on the wiki: told with it when the file was found by name, else the
 * item's own key. */
const fileId = (item) => item.info.pageid ?? item.key;

function unusable(info) {
  if (!ENDINGS[info.mime]) return `not a jpg or png (${info.mime})`;
  return info.size > LIMIT && !STEPS.some((width) => width < info.width)
    ? "over 500 KB, and too narrow for a smaller copy"
    : null;
}

export function planPictures({ items, infos }, { list, held }, folder = FOLDER) {
  const plan = {
    new: [],
    changed: [],
    lacking: [],
    unchanged: [],
    gone: [],
    missing: [],
    unusable: [],
  };
  const seen = new Set();
  for (const about of items) {
    const info = infos.get(about.key);
    if (!info) {
      plan.missing.push(about);
      continue;
    }
    seen.add(String(about.key));
    const entry = list[about.key];
    const base = `${about.key}-${info.sha1.slice(0, 8)}`;
    const item = { ...about, info, base, ...(entry && { entry }) };
    const why = unusable(info);
    if (why) plan.unusable.push({ ...item, why });
    else if (!entry) plan.new.push(item);
    else if (entry.file.replace(/\.\w+$/, "") !== base) plan.changed.push(item);
    else
      plan[filesOfEntry(entry, folder).every((n) => held.has(n)) ? "unchanged" : "lacking"].push(
        item,
      );
  }
  plan.gone = Object.entries(list)
    .filter(([id]) => !seen.has(id))
    .map(([id, entry]) => ({
      key: Number(id),
      file: entry.file,
      lost: filesOfEntry(entry, folder).some((name) => !held.has(name)),
    }));
  return plan;
}

/** Sends one item of `items` a call: the large picture, then the small one. The addresses of the
 * wiki's copies are asked 50 items at a time, and only of copies that are sure to be needed. A name
 * the bucket holds is not asked of the wiki again. */
function sender({ items, wiki, bucket, held }, folder) {
  const copies = new Map(STEPS.map((width) => [width, new Map()]));
  const fileOf = (item) => `${item.base}.${ENDINGS[item.info.mime]}`;
  const narrower = (info) => STEPS.filter((width) => width < info.width);
  const needs = (item, width) => {
    const file = fileOf(item);
    const { info } = item;
    // Every item wider than the small copy needs that width, as the small one or on the way to it.
    if (width === SMALL_WIDTH && info.width > width && !held.has(folder + SMALL + file))
      return true;
    return info.size > LIMIT && narrower(info)[0] === width && !held.has(folder + file);
  };

  async function copyOf(item, width) {
    const known = copies.get(width);
    if (!known.has(item.key)) {
      const later = items.slice(items.indexOf(item) + 1);
      const asked = [item, ...later.filter((o) => !known.has(o.key) && needs(o, width))].slice(
        0,
        AT_ONCE,
      );
      const answered = await wiki.thumbs(asked.map(fileId), width);
      for (const other of asked) known.set(other.key, answered.get(fileId(other)));
    }
    const copy = known.get(item.key);
    if (!copy) throw new Error(`the wiki gave no ${width} wide copy`);
    return copy;
  }

  /** A copy's bytes. It has no sha1: it must be a whole picture, as wide as the wiki said. */
  async function download(item, width) {
    const copy = await copyOf(item, width);
    const bytes = await wiki.download(copy.url);
    if (pixelsOf(bytes)?.width !== copy.width) {
      throw new Error(`the ${width} wide copy is not ${copy.width} px wide`);
    }
    if (!isWhole(bytes)) throw new Error(`the ${width} wide copy is cut short`);
    return { bytes, width: copy.width, height: copy.height };
  }

  async function put(name, bytes) {
    const { ending, type } = typeOf(bytes);
    if (!name.endsWith(`.${ending}`)) throw new Error(`a ${ending} under the name ${name}`);
    try {
      await bucket.put(name, bytes, { type, sha1: digest("sha1", bytes) });
    } catch (error) {
      throw Object.assign(error, { ofBucket: true });
    }
    return { name, bytes: bytes.length };
  }

  async function large(item) {
    const { info } = item;
    if (info.size <= LIMIT) {
      const bytes = await wiki.download(info.url);
      if (digest("sha1", bytes) !== info.sha1) throw new Error("the download's sha1 differs");
      if (bytes.length > LIMIT) throw new Error("over 500 KB");
      return { bytes, width: info.width, height: info.height };
    }
    for (const width of narrower(info)) {
      const copy = await download(item, width);
      if (copy.bytes.length <= LIMIT) return copy;
    }
    throw new Error("no copy of it is 500 KB or less");
  }

  /** The size in pixels of a large picture the bucket already holds. */
  async function sizeHeld(item, file) {
    if (item.entry?.file === file) return item.entry;
    const size = pixelsOf(await bucket.read(folder + file));
    if (!size) throw new Error(`the bucket's ${folder}${file} has no size`);
    return size;
  }

  return async (item) => {
    const file = fileOf(item);
    const stored = [];
    let size;
    if (held.has(folder + file)) size = await sizeHeld(item, file);
    else {
      const picture = await large(item);
      stored.push(await put(folder + file, picture.bytes));
      size = picture;
    }
    const small = folder + SMALL + file;
    if (size.width > SMALL_WIDTH && !held.has(small)) {
      const { bytes } = await download(item, SMALL_WIDTH);
      if (bytes.length > LIMIT) throw new Error("the small copy is over 500 KB");
      stored.push(await put(small, bytes));
    }
    return { file, stored, width: size.width, height: size.height };
  };
}

const line = (i) =>
  `  ${i.key}  ${i.sport} ${i.type}  ${i.info.width}x${i.info.height} ${Math.round(i.info.size / 1000)} KB  ${i.wiki}`;

/** What the sync asks of a kind (`sync-live-wiki.mjs`) of such pictures. `find(wiki, root)` gives
 * `{ items, infos }`: an item is `{ key, sport, type, wiki }`, and `infos` holds, by key, what the
 * wiki says of its file. `title` starts the headings of `check`'s lists. */
export function sizedKind({ name, title, folder, list, find }) {
  return {
    name,
    folders: [folder],
    list,
    find,
    plan: (found, { list: entries, held }) => planPictures(found, { list: entries, held }, folder),
    key: (item) => item.key,
    entry: (_item, file, { width, height }) => ({ file, width, height }),
    filesOf: (entry) => filesOfEntry(entry, folder),
    sender: (parts) => sender(parts, folder),
    /** Its lists are long: written every so many pictures, and at the end. */
    every: 25,
    /** What `check` counts of a picture to send: at most, the small copy not counted. */
    bytes: (item) => Math.min(item.info.size, LIMIT),
    sections: [
      ["new", `${title}, new`, line],
      ["changed", `${title}, changed`, line],
      ["lacking", `${title}, listed but not in the bucket (sent again)`, line],
      [
        "gone",
        `${title}, gone from the wiki or our data (ours stays)`,
        (i) => `  ${i.key}  ${i.file}${i.lost ? "  (the bucket lacks it too)" : ""}`,
      ],
      ["missing", `${title}, the file is not on the wiki`, (i) => `  ${i.key}  ${i.wiki}`],
      ["unusable", `${title}, cannot be sent`, (i) => `${line(i)}  ${i.why}`],
    ],
    summary: (c, sending) => {
      const heavy = sending.filter((i) => i.info.size > LIMIT).length;
      return `${name}: ${c.new.length} new, ${c.changed.length} changed, ${c.lacking.length} lacking, ${c.gone.length} gone, ${c.missing.length} file missing, ${c.unusable.length} cannot be sent, ${c.unchanged.length} unchanged, ${heavy} of those to send are over 500 KB and go as smaller copies (counted as 500 KB, small copies not counted)`;
    },
  };
}

export const kind = sizedKind({
  name: "collectibles",
  title: "Collectibles",
  folder: FOLDER,
  list: { key: "collectibles", path: ["collectibles", "pictures.json"] },
  find: async (wiki, root) => {
    const items = itemsOf(root);
    return { items, infos: await wiki.filesById(items.map((item) => item.key)) };
  },
});
