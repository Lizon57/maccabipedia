import { describe, expect, it } from "vitest";
import {
  linkHref,
  pageDescription,
  runParts,
  sameTune,
  shapeDraw,
  songFacts,
  splitName,
} from "./model";
import { fullSong, lyric, plainSong, run } from "./song.fixtures";

const labels = (page = fullSong()) => songFacts(page).map((fact) => fact.label);

describe("songFacts", () => {
  it("lists the facts in the owner's order, the other name first", () => {
    expect(labels()).toEqual([
      "שם השיר",
      "עונת בכורה",
      "עונת הזכייה",
      "משחק בכורה",
      "ארגון",
      "מבצע",
      "שיר מקור",
    ]);
  });

  it("leaves out what is unknown, and a song with nothing known has no facts", () => {
    expect(songFacts(plainSong())).toEqual([]);
  });

  it("links a season we hold and writes one we do not as text", () => {
    const page = fullSong();
    page.win_season = { label: "1999/00", slug: null };
    const [, season, win] = songFacts(page);
    expect(season?.main).toEqual({
      kind: "link",
      text: "1976/77",
      href: "/football/seasons/1976-77",
    });
    expect(win?.main).toEqual({ kind: "link", text: "1999/00", href: null });
  });

  it("names the premiere game 'מול', with the date and competition under it", () => {
    const game = songFacts(fullSong()).find((fact) => fact.label === "משחק בכורה");
    expect(game?.main).toEqual({
      kind: "link",
      text: "מול יריבה לדוגמה",
      href: "/football/games/11",
    });
    expect(game?.below).toEqual([{ kind: "text", text: "1 ביוני 1977 · ליגה" }]);
  });

  it("links the organisation's other songs to the portal's list, and not when there are none", () => {
    const org = (page = fullSong()) => songFacts(page).find((fact) => fact.label === "ארגון");
    expect(org()?.below).toEqual([
      {
        kind: "link",
        text: "עוד 2 שירים של הארגון",
        href: `/songs?org=${encodeURIComponent("ארגון לדוגמה").replaceAll("%20", "+")}#results`,
      },
    ]);
    const none = fullSong();
    if (none.organisation) none.organisation.other_songs = 0;
    expect(org(none)?.below).toEqual([]);
  });

  it("gives the player his sport and his other songs by name", () => {
    const page = fullSong();
    page.player = {
      name: "חלוץ",
      id: 5,
      sport: "basketball",
      other_songs: [{ id: 30, name: "חלוץ 2" }],
    };
    const fact = songFacts(page).find((f) => f.label === "השחקן");
    expect(fact?.main).toEqual({ kind: "link", text: "חלוץ", href: "/players/5" });
    expect(fact?.below[0]).toEqual({ kind: "text", text: "כדורסל" });
    expect(fact?.below[1]).toEqual({
      kind: "songs",
      label: "שירי שחקן נוספים:",
      items: [{ kind: "link", text: "חלוץ 2", href: "/songs/30" }],
    });
  });
});

describe("the original song", () => {
  const original = (value: Partial<NonNullable<ReturnType<typeof fullSong>["original"]>>) => {
    const page = fullSong();
    page.original = { name: null, performer: null, url: null, ...value };
    return songFacts(page).find((fact) => fact.label === "שיר מקור");
  };

  it("has its name as the link and the performer under it", () => {
    const fact = original({ name: "שם", performer: "מבצע", url: "https://example.com/a" });
    expect(fact?.main).toEqual({ kind: "external", text: "שם", href: "https://example.com/a" });
    expect(fact?.below).toEqual([{ kind: "text", text: "מבצע" }]);
  });

  it("uses the performer as the link's text when there is no name", () => {
    const fact = original({ performer: "מבצע", url: "https://example.com/a" });
    expect(fact?.main).toEqual({ kind: "external", text: "מבצע", href: "https://example.com/a" });
    expect(fact?.below).toEqual([]);
  });

  it("says 'לשיר המקור' when there is only a link, and nothing with neither", () => {
    expect(original({ url: "https://example.com/a" })?.main).toMatchObject({ text: "לשיר המקור" });
    expect(original({})).toBeUndefined();
  });
});

describe("sameTune and the page texts", () => {
  it("lists the songs on the same tune, or none", () => {
    expect(sameTune(fullSong())?.items).toHaveLength(2);
    expect(sameTune(plainSong())).toBeNull();
  });

  it("adds the organisation to the description", () => {
    expect(pageDescription(fullSong())).toBe("שיר:שיר לדוגמה (1976/77) במכביפדיה, ארגון לדוגמה");
    expect(pageDescription(plainSong())).toBe("שיר:שיר פשוט במכביפדיה");
  });
});

describe("splitName", () => {
  it("draws a season in brackets at the end small, and keeps a number", () => {
    expect(splitName("שיר לדוגמה (1976/77)")).toEqual({ main: "שיר לדוגמה", sub: "1976/77" });
    expect(splitName("חלוץ 2")).toEqual({ main: "חלוץ 2", sub: null });
    expect(splitName("שיר (בלי שנה)")).toEqual({ main: "שיר (בלי שנה)", sub: null });
  });
});

describe("linkHref", () => {
  it("is an address only for a page we hold", () => {
    expect(linkHref({ kind: "game", sport: "football", id: 3, slug: null })).toBe(
      "/football/games/3",
    );
    expect(linkHref({ kind: "song", sport: null, id: 4, slug: null })).toBe("/songs/4");
    expect(linkHref({ kind: "season", sport: "football", id: null, slug: null })).toBeNull();
    expect(linkHref({ kind: "player", sport: null, id: null, slug: null })).toBeNull();
    expect(linkHref(null)).toBeNull();
  });
});

describe("runParts", () => {
  it("cuts a run with a chord after its first word, so the chord wraps with it", () => {
    const parts = runParts(lyric(" אחת שתיים שלוש", { chord: "Am" }));
    expect(parts.map((p) => [p.text, p.chord])).toEqual([
      [" ", null],
      ["אחת", "Am"],
      [" שתיים שלוש", null],
    ]);
  });

  it("leaves a run with no chord whole", () => {
    expect(runParts(lyric("אחת שתיים")).map((p) => p.text)).toEqual(["אחת שתיים"]);
    expect(run("x").source).toBeNull();
  });
});

describe("shapeDraw", () => {
  it("reads six strings, low E first", () => {
    expect(shapeDraw("x02210")).toEqual({ strings: ["x", 0, 2, 2, 1, 0], base: 1 });
  });

  it("starts a high shape at its lowest fret, and refuses a bad one", () => {
    expect(shapeDraw("577655")?.base).toBe(5);
    expect(shapeDraw("x0221")).toBeNull();
    expect(shapeDraw("x0221a")).toBeNull();
  });
});
