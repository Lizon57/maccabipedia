import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { playerModel } from "@/lib/player/model";
import type { PlayerPhoto } from "@/lib/player/photo";
import { goalkeeper, striker } from "@/lib/player/player.fixtures";
import { PlayerView } from "./player-view";

const html = (page = striker(), photo: PlayerPhoto | null = null) =>
  renderToStaticMarkup(
    createElement(PlayerView, { model: { ...playerModel(page, "2026-12-24"), photo } }),
  );
const count = (text: string, part: string) => text.split(part).length - 1;

describe("PlayerView", () => {
  const out = html();

  it("has one h1, the name, and names every icon beside it", () => {
    expect(count(out, "<h1")).toBe(1);
    expect(out).toMatch(/<h1[^>]*>שחקן לדוגמה<\/h1>/);
    expect(out).toContain('aria-label="קפטן"');
    expect(out).toContain('aria-label="שחקן בית"');
    expect(out).not.toContain('aria-label="מתאזרח"');
  });

  it("puts the three views, each with its title and its rows, in the HTML", () => {
    expect(count(out, "<table")).toBe(3);
    for (const title of ["לפי עונה", "לפי מסגרת", "לפי יריבה"]) {
      expect(out).toMatch(new RegExp(`<h3[^>]*>${title}</h3>`));
    }
    // Every season, and every competition of a closed season too (CSS hides them).
    for (const label of ["2024/25", "2023/24", "2022/23", "2015/16", "2013/14"]) {
      expect(out).toContain(`>${label}</a>`);
    }
    expect(count(out, "הליגה האירופית")).toBeGreaterThanOrEqual(2); // season row and kind row
    expect(out).toContain("הפועל תל אביב");
  });

  it("opens the newest season only, and names each plus button with its season", () => {
    expect(count(out, 'data-open="true"')).toBe(1);
    // the four other seasons and the kinds of competition; a period starts open
    const seasons = [
      ...out.matchAll(/aria-expanded="(\w+)" aria-label="פירוט לפי מסגרת: ([^"]+)"/g),
    ];
    expect(seasons.map((each) => each[1])).toEqual(["true", "false", "false", "false", "false"]);
    expect(out).not.toMatch(/data-away/);
    expect(out).toContain('aria-label="פירוט לפי מסגרת: 2024/25"');
    expect(out).toContain('aria-expanded="true"');
  });

  it("ends the season and competition tables with the total row, and the opponents' table with none", () => {
    expect(count(out, "סך הכול")).toBe(2);
    expect(out).toContain("2 היריבות עם הכי הרבה משחקים, מתוך 41"); // the fixture lists 2
  });

  it("links each season to its page", () => {
    expect(out).toContain('href="/football/seasons/2024-25"');
  });

  it("makes every table a named scroll region with every short heading explained", () => {
    expect(out.match(/<section[^>]*tabindex="0"/g)).toHaveLength(3);
    expect(out).toContain('<abbr class="');
    expect(out).toContain('title="ממוצע למשחק"');
    expect(out).toContain("אפשר לגלול את הטבלה הצידה ולמטה");
  });

  it("renders the details twice, for the hero and for the phone card, and the titles twice", () => {
    expect(count(out, "25 ביולי 1987 (39)")).toBe(2);
    expect(count(out, "4 תארים")).toBe(2);
  });

  it("gives the table the whole width (no side column) when there is no titles card", () => {
    expect(count(html(goalkeeper()), "_with-side_")).toBe(0);
    expect(count(out, "_with-side_")).toBe(1);
  });

  it("has no link while a season has none, and never an href of #", () => {
    expect(out).not.toContain('href="#"');
  });

  it("puts the song and album section between the phone cards and the career, only with a tile", () => {
    expect(out).not.toContain("album-heading");
    const page = striker({ album: { stickers: 32, photos: 54 } });
    const withAlbum = html(page);
    const at = (text: string) => withAlbum.indexOf(text);
    expect(at("מהאלבום")).toBeGreaterThan(at("titles-heading"));
    expect(at("מהאלבום")).toBeLessThan(at("career-heading"));
    expect(count(withAlbum, 'aria-labelledby="album-heading"')).toBe(1);
  });

  it("shows the photo card, with an empty alt and the count as one text, when there is a photo", () => {
    const photo = { src: "/players/photos/13458.webp", position: "54% 10%" };
    const withPhoto = html(striker(), photo);
    expect(withPhoto).toContain('src="/players/photos/13458.webp"');
    expect(withPhoto).toContain('alt=""');
    expect(withPhoto).toContain("--photo-position:54% 10%");
    expect(withPhoto).toMatch(
      /<p class="[^"]*foot[^"]*"><span[^>]*>[^<]+<\/span> <span[^>]*>הופעות<\/span><\/p>/,
    );
    expect(count(withPhoto, ">הופעות</span>")).toBe(1); // one box only: the card replaces the CountBox
    expect(count(out, ">הופעות</span>")).toBe(1);
    expect(count(out, "<img")).toBe(0);
  });
});

describe("the titles card's seasons", () => {
  it("are links to the seasons", () => {
    const card = html().match(/4 תארים<[\s\S]*?<\/ul>/)?.[0] ?? "";
    expect(card).toMatch(/<a [^>]*href="\/football\/seasons\/2013-14"[^>]*>2013\/14<\/a>/);
  });
});
