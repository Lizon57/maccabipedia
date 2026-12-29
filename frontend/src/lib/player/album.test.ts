import { describe, expect, it } from "vitest";
import type { PlayerPage } from "../api/types";
import { PICTURES } from "../pictures.fixtures";
import held from "../songs/stills.json";
import { albumModel, type LinePart, songLine } from "./album";

type Song = NonNullable<PlayerPage["song"]>;
const STILL = held[0] as string; // a video ID we hold a still of

const song = (over: Partial<Song> = {}): Song => ({
  id: 3841,
  name: "ערן זהבי",
  season: "2012/13",
  original_name: "רקדי",
  original_performer: "ישי לוי",
  youtube_id: null,
  count: 1,
  ...over,
});
const album = (stickers = 0, photos = 0) => ({ stickers, photos });

/** The words of a line without its marks, as a reader hears them. */
function lineText(line: LinePart[]): string {
  return line.map((part) => (part.kind === "quoted" ? `״${part.text}״` : part.text)).join("");
}

describe("the title", () => {
  it("is 'from the stand and the album' with a song and an album tile", () => {
    expect(albumModel({ song: song(), album: album(32, 54) })?.title).toBe("מהיציע והאלבום");
    expect(albumModel({ song: song(), album: album(0, 4) })?.title).toBe("מהיציע והאלבום");
  });

  it("is 'from the album' with no song, and 'from the stand' with only a song", () => {
    expect(albumModel({ song: null, album: album(5, 32) })?.title).toBe("מהאלבום");
    expect(albumModel({ song: song(), album: album() })?.title).toBe("מהיציע");
  });

  it("has no section for a player with nothing", () => {
    expect(albumModel({ song: null, album: album() })).toBeNull();
  });
});

describe("the tiles", () => {
  it("are the stickers and then the photos, and a number of 0 is no tile", () => {
    const tiles = (stickers: number, photos: number) =>
      albumModel({ song: song(), album: album(stickers, photos) })?.tiles;
    expect(tiles(32, 54)).toEqual([
      { kind: "sticker", name: "מדבקות וקלפים", count: 32 },
      { kind: "photo", name: "תמונות", count: 54 },
    ]);
    expect(tiles(0, 9)).toEqual([{ kind: "photo", name: "תמונות", count: 9 }]);
    expect(tiles(3, 0)).toEqual([{ kind: "sticker", name: "מדבקות וקלפים", count: 3 }]);
    expect(tiles(0, 0)).toEqual([]);
  });
});

describe("the song tile", () => {
  const tile = (over: Partial<Song> = {}) => albumModel({ song: song(over), album: album() })?.song;

  it("links to the song page and says its name", () => {
    expect(tile()).toMatchObject({ href: "/songs/3841", name: "ערן זהבי", label: "שיר השחקן" });
  });

  it("says which of several songs it is", () => {
    expect(tile({ count: 3 })?.label).toBe("שיר השחקן · 1 מתוך 3");
    expect(tile({ count: 2 })?.label).toBe("שיר השחקן · 1 מתוך 2");
  });

  it("has the still of its video when we hold one, else none (the clef)", () => {
    expect(tile({ youtube_id: STILL })?.still).toBe(`${PICTURES}/songs/stills/${STILL}.jpg`);
    expect(tile({ youtube_id: "zzzzzzzzzzz" })?.still).toBeNull();
    expect(tile({ youtube_id: null })?.still).toBeNull();
  });
});

describe("the muted line", () => {
  const line = (over: Partial<Song>) => {
    const found = songLine(song(over));
    return found === null ? null : lineText(found);
  };

  it("tells the tune, its performer and the season", () => {
    expect(line({})).toBe("לפי ״רקדי״ של ישי לוי · 2012/13");
  });

  it("leaves out what is not known: the performer, the tune, the season", () => {
    expect(line({ original_performer: null })).toBe("לפי ״רקדי״ · 2012/13");
    expect(line({ original_name: null })).toBe("לפי שיר של ישי לוי · 2012/13");
    expect(line({ season: null })).toBe("לפי ״רקדי״ של ישי לוי");
    expect(line({ original_name: null, original_performer: null })).toBe("2012/13");
    expect(line({ original_name: null, original_performer: "X", season: null })).toBe(
      "לפי שיר של X",
    );
  });

  it("is none when nothing is known", () => {
    expect(line({ original_name: null, original_performer: null, season: null })).toBeNull();
  });

  it("marks a name for isolation and the season to read left to right", () => {
    expect(songLine(song())?.map((part) => part.kind)).toEqual([
      "text",
      "quoted",
      "text",
      "name",
      "text",
      "season",
    ]);
  });
});
