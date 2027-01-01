// Squad photos (T141): the wiki's `תמונה קבוצתית` files, one per season of a sport. The list is
// `lib/season/squad-photos.json`, `<sport>-<season>` to `{ file, wiki, sha1, wide }`.
import { readdirSync } from "node:fs";
import path from "node:path";
import { unusable } from "./profiles.mjs";
import { clean } from "./wiki.mjs";

export const FOLDER = "seasons/squads/";
/** The starts of a squad photo's file name, each sport's way of writing it. */
const PREFIXES = ["", "כדורסל - ", "כדורסל ", "כדורעף - ", "כדורעף "].flatMap((sport) => [
  `${sport}תמונה קבוצתית`,
  `${sport}תמונת קבוצתית`,
]);
const SPORTS = { כדורסל: "basketball", כדורעף: "volleyball" };
const NAME = /^(?:(כדורסל|כדורעף)(?: -)? )?תמונ[הת] קבוצתית (.+)\.\w+$/;

/** Every squad photo of the wiki. */
export async function findSquads(wiki) {
  const found = new Map();
  for (const prefix of PREFIXES) {
    for (const info of await wiki.filesByPrefix(prefix)) {
      const name = clean(info.name);
      const parts = NAME.exec(name);
      if (parts) {
        found.set(name, {
          wiki: name,
          sport: SPORTS[parts[1]] ?? "football",
          rest: parts[2],
          info,
        });
      }
    }
  }
  return [...found.values()];
}

/** The seasons we have, as `<sport>-<season>`. Not a rule: some are one year (football's 1939) and one
 * is two (basketball's 1958-60), and a photo of a season we lack would never be shown. */
export function seasonsOf(root) {
  return new Set(
    ["football", "basketball", "volleyball"].flatMap((sport) =>
      readdirSync(path.join(root, "data", "static", sport, "games")).map(
        (file) => `${sport}-${path.parse(file).name}`,
      ),
    ),
  );
}

/** What the wiki's squad photos ask of the list. A file named exactly by a season of ours is that season's;
 * any other, and two files of one season, wait for a choice (`choices.json`: file to a season, or
 * null for "not this one"). */
export function planSquads(files, { ours, list, choices, held }) {
  const plan = {
    new: [],
    changed: [],
    lacking: [],
    unchanged: [],
    gone: [],
    choose: [],
    unusable: [],
  };
  const seasons = new Map();
  for (const file of files) {
    const choice = choices[file.wiki];
    if (choice === null) continue;
    const key = `${file.sport}-${choice ?? file.rest}`;
    if (!ours.has(key)) plan.choose.push(file);
    else {
      if (!seasons.has(key)) seasons.set(key, []);
      seasons.get(key).push({ ...file, key, chosen: choice !== undefined });
    }
  }
  const waiting = new Set();
  for (const [key, group] of seasons) {
    const chosen = group.filter((file) => file.chosen);
    const taken = chosen.length ? chosen : group;
    if (taken.length > 1) {
      waiting.add(key);
      plan.choose.push(...taken);
      continue;
    }
    const [{ chosen: _, ...item }] = taken;
    const entry = list[key];
    const why = unusable(item.info);
    if (why) plan.unusable.push({ ...item, why });
    else if (entry) {
      const listed = { ...item, entry, base: entry.file.replace(/\.\w+$/, "") };
      if (entry.sha1 !== item.info.sha1) plan.changed.push(listed);
      else plan[held.has(FOLDER + entry.file) ? "unchanged" : "lacking"].push(listed);
    } else plan.new.push({ ...item, base: `${key}-squad` });
  }
  plan.gone = Object.entries(list)
    .filter(([key]) => !seasons.has(key) && !waiting.has(key))
    .map(([key, entry]) => ({ key, file: entry.file, lost: !held.has(FOLDER + entry.file) }));
  return plan;
}

export function squadEntry(item, file) {
  const wide = item.info.width > item.info.height;
  return { file, wiki: item.wiki, sha1: item.info.sha1, wide };
}

const squad = (i) => `  ${i.base}  <- ${i.wiki}  ${i.info.width}x${i.info.height}`;

/** What the sync asks of a kind (`sync-live-wiki.mjs`). */
export const kind = {
  name: "squads",
  folders: [FOLDER],
  list: { key: "squads", path: ["season", "squad-photos.json"] },
  find: (wiki) => findSquads(wiki),
  plan: (found, { root, list, choices, held }) =>
    planSquads(found, { ours: seasonsOf(root), list, choices: choices.squads, held }),
  key: (item) => item.key,
  entry: squadEntry,
  filesOf: (entry) => [FOLDER + entry.file],
  sections: [
    ["new", "Squads, new", squad],
    ["changed", "Squads, changed", squad],
    ["lacking", "Squads, listed but not in the bucket (sent again)", squad],
    [
      "gone",
      "Squads, gone from the wiki (ours stays)",
      (i) =>
        `  ${i.key}  ${i.file}${i.lost ? "  (the bucket lacks it too: broken on the site)" : ""}`,
    ],
    [
      "choose",
      "Squads, need a choice: no season of ours, or two files for one",
      (i) => `  ${i.sport}  ${i.wiki}  ${i.info.width}x${i.info.height}`,
    ],
    ["unusable", "Squads, cannot be sent", (i) => `  ${i.wiki}  ${i.why}`],
  ],
  summary: (s) =>
    `squads: ${s.new.length} new, ${s.changed.length} changed, ${s.lacking.length} lacking, ${s.gone.length} gone, ${s.choose.length} need a choice, ${s.unchanged.length} unchanged`,
};
