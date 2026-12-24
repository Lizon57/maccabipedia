// Invented songs for the tests (T49): no real lyrics, no real people. Each builder returns a fresh
// object, so a test can change what it needs.
import type { LyricRun, SongPage, TextRun } from "@/lib/api/types";

export const run = (text: string, extra: Partial<TextRun> = {}): TextRun => ({
  text,
  bold: false,
  url: null,
  link: null,
  source: null,
  ...extra,
});

export const lyric = (text: string, extra: Partial<LyricRun> = {}): LyricRun => ({
  text,
  bold: false,
  link: null,
  chord: null,
  ...extra,
});

/** Every part of the page: two songs on the same tune, an organisation, notes, sources, extras. */
export function fullSong(): SongPage {
  return {
    id: 7,
    name: "שיר לדוגמה (1976/77)",
    other_name: "שם אחר לדוגמה",
    sport: "football",
    kind: "championship",
    wiki_page_id: 900001,
    wiki_page_name: "שיר:שיר לדוגמה (1976/77)",
    season: { label: "1976/77", slug: "1976-77" },
    win_season: { label: "1976/77", slug: "1976-77" },
    premiere_game: {
      opponent: "יריבה לדוגמה",
      played_on: "1977-06-01",
      competition: "ליגה",
      id: 11,
    },
    organisation: { name: "ארגון לדוגמה", other_songs: 2 },
    performer: [run("מבצע לדוגמה")],
    original: { name: "שיר מקור", performer: "מבצע מקור", url: "https://example.com/original" },
    player: null,
    same_tune: [
      { id: 8, name: "שיר שני" },
      { id: 9, name: "שיר שלישי" },
    ],
    stanzas: [
      [
        {
          runs: [lyric("שורה ראשונה ", { chord: "Am" }), lyric("של המילים", { chord: "G" })],
          notes: [1],
        },
        {
          runs: [
            lyric("שורה שנייה עם "),
            lyric("חלוץ", { link: { kind: "player", sport: null, id: 5, slug: null } }),
          ],
          notes: [],
        },
      ],
      [{ runs: [lyric("בית שני", { bold: true })], notes: [] }],
    ],
    chords: {
      shapes: [
        { name: "Am", frets: "x02210" },
        { name: "G", frets: "320003" },
      ],
      tabs: ["e|--0--|", "B|--1--|"],
    },
    videos: [
      {
        site: "youtube",
        youtube_id: "AAAAAAAAAAA",
        url: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
      },
      {
        site: "youtube",
        youtube_id: "BBBBBBBBBBB",
        url: "https://www.youtube.com/watch?v=BBBBBBBBBBB",
      },
      { site: "facebook", youtube_id: null, url: "https://www.facebook.com/example/videos/1" },
    ],
    about: [
      [
        run("טקסט על השיר "),
        run("", { source: 1 }),
        run(" וקישור ", { url: "https://example.com/x" }),
      ],
    ],
    line_notes: [
      { number: 1, runs: [run("הסבר לשורה")] },
      { number: 2, runs: [run("הערה בלי שורה")] },
    ],
    sources: [[run("מקור ראשון", { url: "https://example.com/s" })]],
    source_link: [run("אתר המקור", { url: "https://example.com/src" })],
    extras: [{ title: "חלק נוסף", paragraphs: [[run("פסקה נוספת")]], videos: [], image: null }],
  };
}

/** Words only: nothing in the second column, no switch. */
export function plainSong(): SongPage {
  return {
    ...fullSong(),
    id: 12,
    name: "שיר פשוט",
    other_name: null,
    kind: "stands",
    season: null,
    win_season: null,
    premiere_game: null,
    organisation: null,
    performer: [],
    original: null,
    same_tune: [],
    stanzas: [[{ runs: [lyric("שורה אחת")], notes: [] }]],
    chords: null,
    videos: [],
    about: [],
    line_notes: [],
    sources: [],
    source_link: [],
    extras: [],
  };
}
