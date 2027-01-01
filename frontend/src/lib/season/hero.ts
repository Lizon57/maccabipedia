// What the season hero shows, as data (T07): the numbers, the shelf, the titles box, the span.
// Strings only, no `Date`. The API sends the shelf already filtered (official only) and in
// order, with `title` set for a won entry, so the front end only puts words on it.
import type { Achievement, SeasonGames, SeasonRecord, SeasonRef, Sport } from "../api/types";
import type { CrumbItem } from "../crumbs";
import { fixed1, fixed2, formatNumber, monthSpan, percent, signedFixed1 } from "../format";
import {
  officialGamesText,
  SEASONS_LIST_TITLE,
  SPORT_LABEL,
  TITLE_LABEL,
  titlesWord,
} from "../labels";
import { type ResultLinks, resultLinks } from "../result-links";
import { links } from "../routes";
import { decadeOf } from "../seasons/address";
import { kindPanelId } from "./section-ids";
import { plainStage } from "./stage";

/** `text` null: the stage is unknown, shown as "לא ידוע" in the muted colour. `href`: the `#` of the
 * games tab of the competition's kind; null when the games have no tab for it. */
export type ShelfCard = {
  key: string;
  name: string;
  text: string | null;
  won: boolean;
  href: string | null;
};
/** `href`: the games the value counts. */
export type SeasonFact = { label: string; value: string; href?: string | null };

export type SeasonHeroModel = {
  h1: string;
  h1Sport: string;
  pageTitle: string;
  breadcrumb: CrumbItem[];
  /** The months of the official games (all games when none is official); null with no games. */
  span: string | null;
  /** null when the season has no game at all: no line (the games section says so). */
  gamesCount: string | null;
  /** The sport's newest season: a badge says it is the current one. */
  current: boolean;
  /** null when no title was won: no box at all. */
  titles: { count: number; word: string } | null;
  /** API order; [] means no shelf. */
  shelf: ShelfCard[];
  /** null when there are no official games: no strip. */
  facts: SeasonFact[] | null;
  previous: SeasonRef | null;
  next: SeasonRef | null;
};

const DASH = "–";

function orDash(value: string | null): string {
  return value ?? DASH;
}

function ratio(a: number, b: number): string {
  return `${formatNumber(a)}:${formatNumber(b)}`;
}

function winsFact(r: SeasonRecord, to: ResultLinks): SeasonFact {
  return {
    label: "ניצחונות",
    value: `${formatNumber(r.wins)} (${percent(r.wins, r.games)}%)`,
    href: to.wins,
  };
}

// A Record over Sport: handball fails `tsc` until it is given facts. The win percent is of
// `record.games` (official games); per-game figures are of the games with a score.
const SEASON_FACTS: Record<Sport, (r: SeasonRecord, to: ResultLinks) => SeasonFact[]> = {
  football: (r, to) => [
    winsFact(r, to),
    { label: "תיקו", value: formatNumber(r.draws), href: to.draws },
    { label: "הפסדים", value: formatNumber(r.losses), href: to.losses },
    { label: "שערים", value: ratio(r.scored, r.conceded) },
    { label: "רשתות נקיות", value: formatNumber(r.clean_sheets) },
  ],
  basketball: (r, to) => {
    // Per-game figures are of the games with a score: an official game with no score
    // (`no_result`) is in `games` and the win percent, but not in the averages.
    const scoredGames = r.games - r.no_result;
    const scored = fixed1(r.scored, scoredGames);
    const conceded = fixed1(r.conceded, scoredGames);
    return [
      winsFact(r, to),
      { label: "הפסדים", value: formatNumber(r.losses), href: to.losses },
      {
        label: "נקודות למשחק",
        value: scored === null || conceded === null ? DASH : `${scored}:${conceded}`,
      },
      { label: "הפרש למשחק", value: orDash(signedFixed1(r.scored - r.conceded, scoredGames)) },
    ];
  },
  volleyball: (r, to) => [
    winsFact(r, to),
    { label: "הפסדים", value: formatNumber(r.losses), href: to.losses },
    { label: "מערכות", value: ratio(r.scored, r.conceded) },
    { label: "יחס מערכות", value: orDash(fixed2(r.scored, r.conceded)) },
  ],
};

/** The kinds the games list has a tab for: those of its official games, none with only one (a single
 * kind has no tab list, `GamesPanels`). */
function tabKinds(data: SeasonGames): ReadonlySet<string> {
  const official = data.games.filter((game) => game.competition.official);
  const kinds = new Set(official.map((game) => game.competition.kind));
  return kinds.size > 1 ? kinds : new Set();
}

/** `place` is in the key: one competition can be on the shelf twice (a cup of two editions). */
function shelfCard(entry: Achievement, place: number, tabs: ReadonlySet<string>): ShelfCard {
  const won = entry.title !== null;
  const { kind } = entry.competition;
  // The wiki's "*" after a stage points at a reason that already stands under the league table
  // (2024/25, the cancelled final): on the box it is a star with no note.
  const stage = entry.stage === null ? null : plainStage(entry.stage);
  return {
    key: `${place}|${entry.competition.id}`,
    // A cup played twice in a season is told apart by its year: "גביע המדינה 1966/67".
    name:
      entry.edition === null
        ? entry.competition.name
        : `${entry.competition.name} ${entry.edition}`,
    text: entry.title !== null ? TITLE_LABEL[entry.title] : stage,
    won,
    href: tabs.has(kind) ? `#${kindPanelId(kind)}` : null,
  };
}

/** From the first to the last official game; all games when none is official. */
function seasonSpan(data: SeasonGames): string | null {
  const official = data.games.filter((game) => game.competition.official);
  const games = official.length > 0 ? official : data.games;
  if (games.length === 0) return null;
  // ISO dates compare as strings.
  const dates = games.map((game) => game.played_on).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first === undefined || last === undefined) return null;
  return monthSpan(first, last);
}

export function seasonHeroModel(
  data: SeasonGames,
  adjacent: { previous: SeasonRef | null; next: SeasonRef | null },
): SeasonHeroModel {
  const sport = SPORT_LABEL[data.sport];
  const h1 = `עונת ${data.season.label}`;
  const won = data.achievements.filter((entry) => entry.title !== null).length;
  const tabs = tabKinds(data);
  return {
    h1,
    h1Sport: ` · ${sport}`,
    pageTitle: `${h1} · ${sport}`,
    breadcrumb: [
      { key: "sport", label: sport, href: links.sport(data.sport) },
      {
        key: "seasons",
        label: SEASONS_LIST_TITLE,
        href: links.sportsSeasons({ sport: data.sport, decade: decadeOf(data.season.start_year) }),
      },
    ],
    span: seasonSpan(data),
    gamesCount: data.games.length === 0 ? null : officialGamesText(data.record.games),
    current: adjacent.next === null,
    titles: won > 0 ? { count: won, word: titlesWord(won) } : null,
    shelf: data.achievements.map((entry, place) => shelfCard(entry, place, tabs)),
    facts:
      data.record.games > 0
        ? SEASON_FACTS[data.sport](
            data.record,
            resultLinks(data.record, { sport: data.sport, season: data.season.slug }),
          )
        : null,
    previous: adjacent.previous,
    next: adjacent.next,
  };
}
