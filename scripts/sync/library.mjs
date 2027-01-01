// The library's covers (T194), in the two sizes of `collectibles.mjs`. The list is
// `lib/library/covers.json`, by the wiki's page ID of the item; our data names the cover's file.
// Only `library/covers/` is the sync's: the banner beside it is sent by hand.
import { readFileSync } from "node:fs";
import path from "node:path";
import { sizedKind } from "./collectibles.mjs";
import { clean } from "./wiki.mjs";

export const FOLDER = "library/covers/";

/** Every item of the library in our data; `wiki` is its cover's file name, empty when none. */
export function itemsOf(root) {
  return ["football", "basketball", "volleyball"].flatMap((sport) => {
    const file = path.join(root, "data", "static", sport, "library.json");
    return JSON.parse(readFileSync(file, "utf8")).map(({ wiki_page_id: key, kind, image }) => ({
      key,
      sport,
      type: kind,
      wiki: clean(image),
    }));
  });
}

export const kind = sizedKind({
  name: "library",
  title: "Library covers",
  folder: FOLDER,
  list: { key: "library", path: ["library", "covers.json"] },
  find: async (wiki, root) => {
    const items = itemsOf(root);
    const files = await wiki.files(items.map((item) => item.wiki).filter(Boolean));
    const infos = new Map(
      items.filter((item) => files.has(item.wiki)).map((item) => [item.key, files.get(item.wiki)]),
    );
    return { items, infos };
  },
});
