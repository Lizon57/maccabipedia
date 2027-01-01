// Player photos (T141): who has one on the wiki today, what to call ours, and what changed since.
// The list is `lib/player/photos.json`, person ID to `{ file, wiki, sha1, wide, position? }`.
// The wiki stores some player pages twice: one person is one item, whatever the rows.
import { readFileSync } from "node:fs";
import path from "node:path";
import { clean } from "./wiki.mjs";

/** Each sport's table of player pages, with the folder of our static data. */
const TABLES = {
  football: "Profiles",
  basketball: "Basketball_Players",
  volleyball: "Volleyball_Players",
};
/** The wiki's own way to say there is no photo. */
const NO_PHOTO = "ללא תמונה.png";
export const FOLDER = "players/profiles/";
const SUFFIX = "-profile";
const MAX_BYTES = 20 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const LETTERS = { ł: "l", ø: "o", đ: "d", ß: "ss", æ: "ae", œ: "oe", þ: "th", ð: "d", ı: "i" };

/** A name in the bucket's letters, or null when it has none of them or letters of another script. */
export function slug(name) {
  const plain = clean(name)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|['’‘`´]/gu, "")
    .replace(/[łøđßæœþðı]/g, (letter) => LETTERS[letter]);
  if (/(?![a-z])\p{L}/u.test(plain)) return null;
  const made = plain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return /[a-z]/.test(made) ? made : null;
}

/** Why a wiki file cannot be sent, or null. */
export function unusable(info) {
  if (!TYPES.has(info.mime)) return `not a jpg, png or webp (${info.mime})`;
  return info.size > MAX_BYTES ? "over 20 MB" : null;
}

/** Our person ID of each player page, by the wiki's page ID. */
export function peopleByPage(root) {
  const found = new Map();
  for (const sport of Object.keys(TABLES)) {
    const file = path.join(root, "data", "static", sport, "profiles.json");
    for (const profile of JSON.parse(readFileSync(file, "utf8"))) {
      found.set(profile.wiki_page_id, profile.person_id);
    }
  }
  return found;
}

/** Every player page of the live wiki, with its photo and foreign name, and what the wiki holds of
 * the photos' files. */
export async function findProfiles(wiki) {
  const rows = [];
  for (const [sport, table] of Object.entries(TABLES)) {
    const fields = "_pageName=page,_pageID=id,ProfilePicture,FullForeignName";
    for (const row of await wiki.cargo(table, fields)) {
      const photo = clean(row.ProfilePicture).replace(/^(file|קובץ)\s*:\s*/i, "");
      rows.push({
        sport,
        pageId: Number(row.id),
        page: clean(row.page),
        photo: photo === NO_PHOTO ? "" : photo,
        foreign: clean(row.FullForeignName),
      });
    }
  }
  const files = await wiki.files(rows.map((row) => row.photo).filter(Boolean));
  return { rows, files };
}

/** A listed name without its ending and without its owner's ID: what a newcomer may not take. */
const stem = (id, file) =>
  file
    .replace(/\.\w+$/, "")
    .replace(new RegExp(`${SUFFIX}$`), "")
    .replace(new RegExp(`-${id}$`), "");

/** The rows of each person, or of each page we have no person for. */
function byPerson(rows, people) {
  const groups = new Map();
  for (const row of rows) {
    const id = people.get(row.pageId);
    const key = id ?? `page ${row.pageId}`;
    if (!groups.has(key)) groups.set(key, { id, rows: [] });
    groups.get(key).rows.push(row);
  }
  return groups.values();
}

/** What the wiki's photos ask of the list and of the bucket (`held`, its names). An item to send has
 * `base`, its name without the ending: a listed one keeps the name it has. Two photos for one person
 * wait for a choice (`choices.json`: person ID to the file). */
export function planProfiles({ rows, files }, { people, list, names, photos = {}, held }) {
  const plan = {
    new: [],
    changed: [],
    lacking: [],
    unchanged: [],
    gone: [],
    choose: [],
    unnamed: [],
    missing: [],
    unusable: [],
    unknown: [],
  };
  const listed = Object.entries(list);
  const taken = new Set(listed.map(([id, entry]) => stem(id, entry.file)));
  const seen = new Set();
  const newcomers = [];
  for (const { id, rows: stored } of byPerson(rows, people)) {
    const named = [...new Set(stored.map((row) => row.photo).filter(Boolean))].sort();
    const found = named.filter((name) => files.has(name));
    const { sport, page } = stored[0];
    const about = { id, sport, page };
    if (id !== undefined && named.length && !found.length) {
      plan.missing.push({ ...about, wiki: named[0] });
    }
    if (!found.length) continue;
    const chosen = found.includes(photos[id]) ? photos[id] : undefined;
    const wiki = chosen ?? found[0];
    const item = { ...about, wiki, info: files.get(wiki) };
    if (id === undefined) {
      plan.unknown.push(item);
      continue;
    }
    seen.add(String(id));
    if (!chosen && new Set(found.map((name) => files.get(name).sha1)).size > 1) {
      plan.choose.push({ ...about, wikis: found });
      continue;
    }
    const entry = list[id];
    const why = unusable(item.info);
    if (why) plan.unusable.push({ ...item, why });
    else if (entry) {
      const known = { ...item, entry, base: entry.file.replace(/\.\w+$/, "") };
      if (entry.sha1 !== item.info.sha1) plan.changed.push(known);
      else plan[held.has(FOLDER + entry.file) ? "unchanged" : "lacking"].push(known);
    } else {
      const foreign = stored.map((row) => row.foreign).sort();
      const name = names[id] ?? foreign.find((text) => slug(text)) ?? "";
      newcomers.push({ ...item, slug: slug(name) });
    }
  }

  const wanted = new Map();
  for (const item of newcomers) wanted.set(item.slug, (wanted.get(item.slug) ?? 0) + 1);
  // Two names never meet, whatever their endings: a "Dan 900" is not person 900, one of two Dans.
  const bases = new Set(listed.map(([, entry]) => entry.file.replace(/\.\w+$/, "")));
  for (const { slug: name, ...item } of newcomers) {
    const shared = taken.has(name) || wanted.get(name) > 1;
    const base = `${shared ? `${name}-${item.id}` : name}${SUFFIX}`;
    if (name === null || bases.has(base)) plan.unnamed.push(item);
    else {
      bases.add(base);
      plan.new.push({ ...item, base });
    }
  }
  plan.gone = listed
    .filter(([id]) => !seen.has(id))
    .map(([id, { file }]) => ({ id: Number(id), file, lost: !held.has(FOLDER + file) }));
  return plan;
}

/** The list's entry once `item` is in the bucket. A position written by hand stays with its picture;
 * a wide photo is cut round the face and needs none. */
export function profileEntry(item, file) {
  const wide = item.info.width > item.info.height;
  const { position, sha1 } = item.entry ?? {};
  const kept = position && !wide && sha1 === item.info.sha1;
  return { file, wiki: item.wiki, sha1: item.info.sha1, wide, ...(kept && { position }) };
}

const player = (i) => `  ${i.id ?? "-"}  ${i.sport}  ${i.page}  <- ${i.wiki}`;
const named = (i) => `  ${i.id}  ${i.base}  ${i.page}  <- ${i.wiki}`;

/** What the sync asks of a kind (`sync-live-wiki.mjs`). */
export const kind = {
  name: "profiles",
  folders: [FOLDER],
  list: { key: "photos", path: ["player", "photos.json"] },
  find: (wiki) => findProfiles(wiki),
  plan: (found, { root, list, choices, held }) =>
    planProfiles(found, {
      people: peopleByPage(root),
      list,
      names: choices.names,
      photos: choices.photos,
      held,
    }),
  key: (item) => item.id,
  entry: profileEntry,
  filesOf: (entry) => [FOLDER + entry.file],
  /** The lists of `check`'s answer: the part of the plan, its title and how a line reads. */
  sections: [
    ["new", "Players, new", named],
    ["changed", "Players, changed", named],
    ["lacking", "Players, listed but not in the bucket (sent again)", named],
    [
      "gone",
      "Players, gone from the wiki (ours stays)",
      (i) =>
        `  ${i.id}  ${i.file}${i.lost ? "  (the bucket lacks it too: broken on the site)" : ""}`,
    ],
    [
      "choose",
      "Players, two photos on the wiki, need a choice (not sent)",
      (i) => `  ${i.id}  ${i.sport}  ${i.page}  <- ${i.wikis.join(" | ")}`,
    ],
    [
      "unnamed",
      "Players, no usable name: none in English, or it would meet another's (not sent)",
      player,
    ],
    ["missing", "Players, the named file is not on the wiki", player],
    ["unusable", "Players, cannot be sent", (i) => `${player(i)}  ${i.why}`],
    ["unknown", "Players we do not have yet (wait for the next export)", player],
  ],
  summary: (p, sending) => {
    const wide = sending.filter((i) => i.info.width > i.info.height).length;
    return `players: ${p.new.length} new, ${p.changed.length} changed, ${p.lacking.length} lacking, ${p.gone.length} gone, ${p.choose.length} need a choice, ${p.unnamed.length} no usable name, ${p.missing.length} file missing, ${p.unknown.length} not ours yet, ${p.unchanged.length} unchanged, ${wide} of those to send are wide`;
  },
};
