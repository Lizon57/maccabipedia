import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlayerPage } from "@/lib/api/types";
import { PICTURES } from "@/lib/pictures.fixtures";
import { albumModel } from "@/lib/player/album";
import held from "@/lib/songs/stills.json";
import { AlbumSection } from "./album-section";

type Song = NonNullable<PlayerPage["song"]>;
const song = (over: Partial<Song> = {}): Song => ({
  id: 3841,
  name: "ערן זהבי",
  season: "2012/13",
  original_name: "רקדי",
  original_performer: "ישי לוי",
  youtube_id: held[0] as string,
  count: 1,
  ...over,
});

const html = (page: Pick<PlayerPage, "song" | "album">) => {
  const model = albumModel(page);
  if (model === null) throw new Error("no section");
  return renderToStaticMarkup(createElement(AlbumSection, { model }));
};
const words = (text: string) =>
  text
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<\/span><span/g, "</span> <span")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
const items = (text: string) => text.match(/<li[\s\S]*?<\/li>/g) ?? [];

describe("the album section", () => {
  const all = html({ song: song(), album: { stickers: 32, photos: 54 } });

  it("is one titled bar that folds, and three tiles: the song, the stickers, the photos", () => {
    expect(all).toMatch(/<h2[^>]*>[\s\S]*?מהיציע והאלבום/);
    expect(all).toContain('id="album-heading"');
    expect(all).toContain("sign-upright"); // the fold's plus and minus
    expect(items(all)).toHaveLength(3);
    expect(words(items(all)[1] as string)).toBe("מדבקות וקלפים 32 פריטים");
    expect(words(items(all)[2] as string)).toBe("תמונות 54 תמונות");
  });

  it("makes the song tile one link to the song page, with its still as a picture with no text", () => {
    const [first] = items(all);
    expect(first?.match(/<a /g)).toHaveLength(1);
    expect(first).toContain('href="/songs/3841"');
    expect(first).toContain(`src="${PICTURES}/songs/stills/${held[0]}.jpg"`);
    expect(first).toContain('alt=""');
    expect(first).toContain('loading="lazy"');
    expect(words(first as string)).toBe("שיר השחקן ערן זהבי לפי ״רקדי״ של ישי לוי · 2012/13");
  });

  it("has no link on the number tiles, and never '(בקרוב)'", () => {
    expect(items(all).slice(1).join("")).not.toContain("<a ");
    expect(all).not.toContain("בקרוב");
  });

  it("draws the clef instead of a picture when we hold no still", () => {
    const out = html({ song: song({ youtube_id: null }), album: { stickers: 0, photos: 0 } });
    expect(out).not.toContain("<img");
    expect(out).toContain("<svg");
    expect(out).toMatch(/<h2[^>]*>[\s\S]*?מהיציע</);
    expect(items(out)).toHaveLength(1);
  });

  it("isolates a Latin name and reads the season left to right", () => {
    const out = html({
      song: song({ name: "Eran Zahavi", original_name: "Rakdi" }),
      album: { stickers: 1, photos: 0 },
    });
    expect(out).toContain("<bdi>Eran Zahavi</bdi>");
    expect(out).toContain("״<bdi>Rakdi</bdi>״"); // the marks and the name in one box
    expect(out).toContain('<bdi dir="ltr">2012/13</bdi>');
  });

  it("with no song is only the number tiles, titled 'from the album'; a single album tile is alone", () => {
    const two = html({ song: null, album: { stickers: 5, photos: 32 } });
    expect(two).toMatch(/<h2[^>]*>[\s\S]*?מהאלבום</);
    expect(items(two)).toHaveLength(2);
    const one = html({ song: null, album: { stickers: 0, photos: 9 } });
    expect(items(one)).toHaveLength(1);
    expect(words(items(one)[0] as string)).toBe("תמונות 9 תמונות");
    expect(words(html({ song: null, album: { stickers: 1, photos: 0 } }))).toContain("פריט");
  });

  it("says 'one photo' and 'one item' for 1", () => {
    const out = html({ song: null, album: { stickers: 1, photos: 1 } });
    expect(words(items(out)[0] as string)).toBe("מדבקות וקלפים 1 פריט");
    expect(words(items(out)[1] as string)).toBe("תמונות 1 תמונה");
  });

  it("says 'one of 3' in the label of the song when he has three", () => {
    const out = html({ song: song({ count: 3 }), album: { stickers: 0, photos: 0 } });
    expect(words(out)).toContain("שיר השחקן · 1 מתוך 3");
  });
});
