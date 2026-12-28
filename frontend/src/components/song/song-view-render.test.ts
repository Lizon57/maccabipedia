import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SongPage } from "@/lib/api/types";
import { songModel } from "@/lib/song/model";
import { fullSong, plainSong } from "@/lib/song/song.fixtures";
import { SongView } from "./song-view";

const html = (page: SongPage) =>
  renderToStaticMarkup(createElement(SongView, { model: songModel(page) }));
const count = (text: string, part: string) => text.split(part).length - 1;

describe("SongView, a song with everything", () => {
  const out = html(fullSong());

  it("has one h1 with the name, the season beside it small, and the kind line", () => {
    expect(count(out, "<h1")).toBe(1);
    expect(out).toMatch(/<h1[^>]*>שיר לדוגמה <small[^>]*><bdi>1976\/77<\/bdi><\/small><\/h1>/);
    expect(out).toContain("שיר אליפות");
  });

  it("says the wiki's disclaimer, once", () => {
    expect(count(out, "הבהרה:")).toBe(1);
    expect(out).toContain("מכביפדיה מביאה את השירים מהיציע כלשונם");
  });

  it("sends the chords and tabs in the HTML, hidden by CSS until the switch is on", () => {
    expect(out).toContain('data-chords="off"');
    expect(out).toContain('role="switch"');
    expect(out).toContain('aria-checked="false"');
    expect(out).toContain(">Am</b>");
    expect(out).toContain("טאבים לגיטרה");
    expect(out).toContain('aria-label="אצבוע Am"');
  });

  it("marks a line note, leads to its note, and leaves a note with no line without a way back", () => {
    expect(out).toContain('id="note-ref-1" href="#note-1"');
    expect(out).toContain('id="note-1"');
    expect(out).toContain('href="#note-ref-1"');
    expect(out).toContain('id="note-2"');
    expect(out).not.toContain('href="#note-ref-2"');
  });

  it("numbers a source on from the notes of the lines, in the same list with its link", () => {
    expect(out).toContain('id="note-ref-3" href="#note-3"');
    expect(out).toContain('href="#note-ref-3"');
    expect(count(out, 'https://example.com/s"')).toBe(1);
    expect(out.indexOf('id="note-3"')).toBeGreaterThan(out.indexOf("חלק נוסף"));
  });

  it("has each video as a link, plays nothing and loads no player before a press", () => {
    expect(out).not.toContain("<iframe");
    expect(out).toContain('href="https://www.youtube.com/watch?v=AAAAAAAAAAA"');
    expect(out).toContain("ביצוע נוסף 1");
    expect(out).toContain("ביצוע נוסף 2");
    expect(out).toContain("https://www.facebook.com/example/videos/1");
  });

  it("opens every outside link in a new tab and says so", () => {
    const outside = out.match(/<a [^>]*href="https?:[^>]*>/g) ?? [];
    expect(outside.length).toBeGreaterThan(4);
    for (const tag of outside) expect(tag).toContain('target="_blank"');
    expect(out).toContain("נפתח בלשונית חדשה");
  });

  it("makes a link of a page we hold and plain text of one we do not", () => {
    expect(out).toContain('href="/players/5"');
    expect(out).toContain('href="/songs/8"');
    expect(out).toContain('href="/football/games/11"');
  });

  it("gives every id once, and a title to each extra", () => {
    const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(out).toContain("חלק נוסף");
    expect(out).toContain("מקור: ");
  });
});

describe("SongView, a song with words only", () => {
  const out = html(plainSong());

  it("has the words and no switch, no tabs, no empty bar", () => {
    expect(out).toContain("שורה אחת");
    expect(out).not.toContain('role="switch"');
    expect(out).not.toContain("data-chords");
    for (const title of ["ביצועים", "על השיר", "טאבים"]) expect(out).not.toContain(title);
  });

  it("has no facts bar when nothing is known", () => {
    expect(out).not.toContain("<dl");
  });
});

describe("the first video's picture", () => {
  const withVideos = (ids: string[]) => {
    const page = fullSong();
    return html({
      ...page,
      videos: ids.map((youtube_id) => ({
        site: "youtube" as const,
        youtube_id,
        url: `https://www.youtube.com/watch?v=${youtube_id}`,
      })),
    });
  };
  const stills = (out: string) => out.match(/<img [^>]*\/songs\/stills\/[^>]*>/g) ?? [];

  it("is the song's still when we hold it, and only the first video has one", () => {
    const out = withVideos(["-HCDXtVNd_g", "-S4_ImEBhk8"]);
    expect(stills(out)).toHaveLength(1);
    expect(stills(out)[0]).toContain("-HCDXtVNd_g.jpg");
  });
  it("is our drawing when we hold none", () => {
    expect(stills(withVideos(["AAAAAAAAAAA"]))).toEqual([]);
  });
});
