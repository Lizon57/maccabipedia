import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { playerModel } from "@/lib/player/model";
import { goalkeeper, guard, hitter, striker } from "@/lib/player/player.fixtures";
import { PlayerView } from "./player-view";

const html = (page = striker()) =>
  renderToStaticMarkup(createElement(PlayerView, { model: playerModel(page, "2026-12-24") }));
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

  it("shows the appearances, the seasons and the strip in the hero", () => {
    expect(out).toContain("309");
    expect(out).toContain("הופעות");
    expect(out).toContain("5 עונות במכבי");
    expect(out).toContain("195 (63%)");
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
    expect(count(out, 'data-open="false"')).toBe(4);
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

  it("shows the period rows for a player with several periods", () => {
    expect(out).toContain("תקופה שנייה");
    expect(out).toContain("תקופה ראשונה");
    expect(count(html(goalkeeper()), "תקופה")).toBe(0);
  });

  it("renders the details twice, for the hero and for the phone card, and the titles twice", () => {
    expect(count(out, "25 ביולי 1987 (39)")).toBe(2);
    expect(count(out, "4 תארים")).toBe(2);
  });

  it("has no titles card and no trophy in the legend without titles", () => {
    const none = html(goalkeeper());
    expect(none).not.toContain("תארים</h");
    expect(none).not.toContain(">תואר<");
  });

  it("gives the table the whole width (no side column) when there is no titles card", () => {
    expect(count(html(goalkeeper()), "_with-side_")).toBe(0);
    expect(count(out, "_with-side_")).toBe(1);
  });

  it("gives a goalkeeper clean sheets and no penalties column", () => {
    const gk = html(goalkeeper());
    expect(gk).toContain("רשתות נקיות");
    expect(gk).not.toContain(">פנדלים<");
  });

  it("writes the star and its line for a partly known volleyball sum", () => {
    const out2 = html(hitter());
    expect(out2).toContain("*");
    expect(out2).toContain("בחלק מהמשחקים הניקוד לא ידוע");
    expect(html(striker())).not.toContain("בחלק מהמשחקים הניקוד לא ידוע");
  });

  it("explains basketball stats that were only partly recorded", () => {
    expect(html(guard())).toContain(
      "קליעות, ריבאונדים, אסיסטים וחטיפות לא נרשמו בכל המשחקים, והסכום הוא של מה שנרשם. קו (–) מסמן נתון שנרשם בפחות ממחצית המשחקים.",
    );
  });

  it("has no link while a season has none, and never an href of #", () => {
    expect(out).not.toContain('href="#"');
  });
});
