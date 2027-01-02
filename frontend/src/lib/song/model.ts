// The song page's view-model (T49): the API's page turned into what the components draw, as
// data. Nothing here touches the DOM; the components only lay it out.
import type {
  LyricLine,
  LyricRun,
  PageLink,
  SongExtra,
  SongKindName,
  SongPage,
  SongRef,
  SongSeason,
  SongVideo,
  Sport,
  TextRun,
} from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { hebrewDate } from "@/lib/format";
import { SPORT_LABEL } from "@/lib/labels";
import { links } from "@/lib/routes";
import { stillOf } from "@/lib/songs/stills";
import { type SongNotes, songNotes } from "./notes";
import { type SongPicture, songPicture } from "./pictures";

export const SONG_KIND_LABEL: Record<SongKindName, string> = {
  stands: "שיר יציע",
  player: "שיר שחקן",
  studio: "שיר אולפן",
  championship: "שיר אליפות",
};

const KIND_PLURAL: Record<SongKindName, string> = {
  stands: "שירי יציע",
  player: "שירי שחקן",
  studio: "שירי אולפן",
  championship: "שירי אליפות",
};

/** The address of a page of ours a run links to, or null when we do not hold it (plain text). */
export function linkHref(link: PageLink | null | undefined): string | null {
  if (!link) return null;
  switch (link.kind) {
    case "player":
      return link.id === null ? null : links.player(link.id);
    case "song":
      return link.id === null ? null : links.song(link.id);
    case "library":
      return link.id === null ? null : links.libraryItem(link.id);
    case "season":
      return link.sport === null || link.slug === null ? null : links.season(link.sport, link.slug);
    case "game":
      return link.sport === null || link.id === null ? null : links.game(link.sport, link.id);
  }
}

/** One piece of a fact's value. A `link` with no address is plain text. */
export type Piece =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string | null }
  | { kind: "external"; text: string; href: string }
  | { kind: "runs"; runs: TextRun[] }
  | { kind: "songs"; label: string; items: Piece[] };

export type Fact = { label: string; main: Piece; below: Piece[] };

const text = (value: string): Piece => ({ kind: "text", text: value });
const link = (value: string, href: string | null): Piece => ({ kind: "link", text: value, href });

const songLink = (song: SongRef): Piece => link(song.name, links.song(song.id));

function seasonFact(label: string, season: SongSeason | null, sport: Sport): Fact | null {
  if (season === null) return null;
  const href = season.slug === null ? null : links.season(sport, season.slug);
  return { label, main: link(season.label, href), below: [] };
}

/** The original song: its name (the outside link's text), else the performer, else "לשיר המקור"
 * when there is a link and nothing else. The performer goes under the name when it is not the
 * name already. */
function originalFact(original: SongPage["original"]): Fact | null {
  if (original === null) return null;
  const { name, performer, url } = original;
  if (url !== null) {
    const shown = name ?? performer ?? "לשיר המקור";
    const below = name !== null && performer !== null ? [text(performer)] : [];
    return { label: "שיר מקור", main: { kind: "external", text: shown, href: url }, below };
  }
  const shown = name ?? performer;
  if (shown === null) return null;
  return {
    label: "שיר מקור",
    main: text(shown),
    below: name !== null && performer !== null ? [text(performer)] : [],
  };
}

function premiereFact(page: SongPage): Fact | null {
  const game = page.premiere_game;
  if (game === null) return null;
  const href = game.id === null ? null : links.game(page.sport, game.id);
  return {
    label: "משחק בכורה",
    main: link(`מול ${game.opponent}`, href),
    below: [text(`${hebrewDate(game.played_on)} · ${game.competition}`)],
  };
}

function organisationFact(page: SongPage): Fact | null {
  const org = page.organisation;
  if (org === null) return null;
  const below: Piece[] = [];
  if (org.other_songs > 0) {
    // The portal's list of the organisation's songs, the song itself among them.
    const words =
      org.other_songs === 1 ? "עוד שיר אחד של הארגון" : `עוד ${org.other_songs} שירים של הארגון`;
    below.push(link(words, links.songs({ org: org.name })));
  }
  return { label: "ארגון", main: text(org.name), below };
}

function playerFact(page: SongPage): Fact | null {
  const player = page.player;
  if (player === null) return null;
  const below: Piece[] = [];
  const sport = player.sport ?? null;
  if (sport !== null) below.push(text(SPORT_LABEL[sport]));
  if (player.other_songs.length > 0) {
    below.push({
      kind: "songs",
      label: "שירי שחקן נוספים:",
      items: player.other_songs.map(songLink),
    });
  }
  const href = player.id === null ? null : links.player(player.id);
  return { label: "השחקן", main: link(player.name, href), below };
}

/** The performer ("מבצע"): its runs, which may hold a link of ours or an outside one. */
function performerFact(page: SongPage): Fact | null {
  if (page.performer.every((run) => run.text.trim() === "")) return null;
  return { label: "מבצע", main: { kind: "runs", runs: page.performer }, below: [] };
}

/** The facts bar, in the owner's order; an unknown fact is not in the list. */
export function songFacts(page: SongPage): Fact[] {
  const facts: (Fact | null)[] = [
    page.other_name === null ? null : { label: "שם השיר", main: text(page.other_name), below: [] },
    seasonFact("עונת בכורה", page.season, page.sport),
    seasonFact("עונת הזכייה", page.win_season, page.sport),
    premiereFact(page),
    organisationFact(page),
    performerFact(page),
    originalFact(page.original),
    playerFact(page),
  ];
  return facts.filter((fact): fact is Fact => fact !== null);
}

/** "שירים על אותה מנגינה:" and its songs; null when there are none. */
export function sameTune(page: SongPage): { label: string; items: Piece[] } | null {
  if (page.same_tune.length === 0) return null;
  return { label: "שירים על אותה מנגינה:", items: page.same_tune.map(songLink) };
}

/** The name without a season in brackets at its end, which is drawn small beside it. */
export function splitName(name: string): { main: string; sub: string | null } {
  const match = /^(.*\S)\s*\(([^()]*\d[^()]*)\)\s*$/.exec(name);
  if (match === null || match[1] === undefined || match[2] === undefined) {
    return { main: name, sub: null };
  }
  return { main: match[1], sub: match[2] };
}

export function songCrumbs(page: SongPage): CrumbItem[] {
  return [
    { key: "songs", label: "שירים", href: links.songs() },
    { key: "kind", label: KIND_PLURAL[page.kind], href: links.songs({ kind: page.kind }) },
    {
      key: "sport",
      label: SPORT_LABEL[page.sport],
      href: links.songs({ kind: page.kind, sport: page.sport }),
    },
  ];
}

export function pageTitle(page: SongPage): string {
  return `שיר: ${page.name}`;
}

export function pageDescription(page: SongPage): string {
  const base = `שיר:${page.name} במכביפדיה`;
  return page.organisation === null ? base : `${base}, ${page.organisation.name}`;
}

// --- The words ---

/** A part of a line: plain text, or the first word of a run with the chord over it. */
export type WordPart = {
  text: string;
  bold: boolean;
  href: string | null;
  chord: string | null;
};
export type WordLine = { parts: WordPart[]; notes: number[] };

/** A run with a chord is cut after its first word (a leading space stays plain): the chord and
 * that word are one unit, so the chord wraps with its word. */
export function runParts(run: LyricRun): WordPart[] {
  const href = linkHref(run.link);
  const whole: WordPart = { text: run.text, bold: run.bold, href, chord: null };
  if (run.chord === null || run.chord === undefined) return [whole];
  const match = /^(\s*)(\S+)([\s\S]*)$/.exec(run.text);
  if (match === null) return [whole];
  const [, lead = "", word = "", rest = ""] = match;
  const parts: WordPart[] = [];
  if (lead !== "") parts.push({ ...whole, text: lead });
  parts.push({ ...whole, text: word, chord: run.chord });
  if (rest !== "") parts.push({ ...whole, text: rest });
  return parts;
}

export function wordLines(stanzas: LyricLine[][]): WordLine[][] {
  return stanzas.map((stanza) =>
    stanza.map((line) => ({ parts: line.runs.flatMap(runParts), notes: line.notes })),
  );
}

// --- The chord shapes ---

export type ShapeDraw = {
  /** Per string, low E first: "x" (muted), 0 (open) or the fret number. */
  strings: ("x" | number)[];
  /** The fret the drawing starts at: 1 draws the nut, more draws that number beside it. */
  base: number;
};

/** Six characters of `x` and `0`-`9`; anything else is not a shape and is left out. */
export function shapeDraw(frets: string): ShapeDraw | null {
  if (!/^[x0-9]{6}$/.test(frets)) return null;
  const strings = [...frets].map((c) => (c === "x" ? "x" : Number(c))) as ("x" | number)[];
  const pressed = strings.filter((s): s is number => typeof s === "number" && s > 0);
  const top = Math.max(0, ...pressed);
  const base = top > 4 ? Math.min(...pressed) : 1;
  return { strings, base };
}

// --- The page ---

export type VideoModel = {
  video: SongVideo;
  title: string;
  /** The main video of the page: larger. */
  main: boolean;
  /** Our copy of its picture; null: the drawn one. */
  still: string | null;
};

/** The titles of a list of performances: the first is named by the song, the others "ביצוע נוסף N"
 * (YouTube's own titles and channels are not ours to show). */
export function videoTitle(songName: string, index: number): string {
  return index === 0 ? songName : `ביצוע נוסף ${index}`;
}

/** The first of a list is the main one, unless the list is an extra's. The page's first video shows
 * the song's still, as its card on the portal does. */
export function videoModels(
  videos: readonly SongVideo[],
  songName: string,
  firstIsMain: boolean,
): VideoModel[] {
  return videos.map((video, index) => {
    const main = firstIsMain && index === 0;
    return {
      video,
      title: videoTitle(songName, index),
      main,
      still: main ? stillOf(video.youtube_id) : null,
    };
  });
}

export type WordsModel = {
  stanzas: WordLine[][];
  chords: SongPage["chords"];
};

export type ExtraModel = {
  /** The heading's id, by the extra's place on the wiki page. */
  id: string;
  title: string;
  picture: SongPicture | null;
  paragraphs: TextRun[][];
  videos: VideoModel[];
};

/** The parts some pages have after the song's template. One with nothing to show (its picture is
 * not one we hold, and no text or video) is left out. */
function extraModels(extras: readonly SongExtra[], songName: string): ExtraModel[] {
  return extras.flatMap((extra, index) => {
    const picture = songPicture(extra.image);
    if (picture === null && extra.paragraphs.length === 0 && extra.videos.length === 0) return [];
    return [
      {
        id: `extra-${index + 1}-heading`,
        title: extra.title,
        picture,
        paragraphs: extra.paragraphs,
        videos: videoModels(extra.videos, songName, false),
      },
    ];
  });
}

export type SongModel = {
  pageTitle: string;
  description: string;
  sport: Sport;
  crumbs: CrumbItem[];
  kind: string;
  name: { main: string; sub: string | null };
  facts: Fact[];
  sameTune: { label: string; items: Piece[] } | null;
  notes: SongNotes;
  words: WordsModel | null;
  videos: VideoModel[];
  /** "על השיר"; null when it has nothing to show. */
  about: { paragraphs: TextRun[][]; source: TextRun[] } | null;
  extras: ExtraModel[];
};

export function songModel(page: SongPage): SongModel {
  const hasAbout = page.about.length > 0 || page.source_link.length > 0;
  return {
    pageTitle: pageTitle(page),
    description: pageDescription(page),
    sport: page.sport,
    crumbs: songCrumbs(page),
    kind: SONG_KIND_LABEL[page.kind],
    name: splitName(page.name),
    facts: songFacts(page),
    sameTune: sameTune(page),
    notes: songNotes(page),
    words:
      page.stanzas.length > 0 ? { stanzas: wordLines(page.stanzas), chords: page.chords } : null,
    videos: videoModels(page.videos, page.name, true),
    about: hasAbout ? { paragraphs: page.about, source: page.source_link } : null,
    extras: extraModels(page.extras, page.name),
  };
}
