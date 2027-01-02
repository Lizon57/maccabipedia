// What the coach page shows, as data (T135): a `CareerModel` with a coach's columns, strip and
// details, and what only his page has. Strings only; `today` is Israel's date.

import type { CoachPage, CoachTotals } from "../api/types";
import { albumModel } from "../career/album";
import { cellsOf } from "../career/columns";
import type { CareerModel, Stat } from "../career/model";
import { otherCareerModel } from "../career/other";
import {
  birthText,
  detailsFrom,
  everyCell,
  hasDash,
  hasStar,
  kindRowsOf,
  opponentRowsOf,
  opponentsNoteOf,
  periodSeasonsOf,
  periodsOf,
  placeText,
  titlesOf,
  winsStat,
} from "../career/rows";
import { formatNumber, hebrewDate, percent } from "../format";
import { FIRST_GAMES, type GameRowModel, gameRow } from "../games-list/rows";
import {
  CAREER_FIRST_COLUMN,
  COACH_BASKETBALL_NOTE,
  COACH_DETAIL_LABEL,
  COACH_FOOTBALL_NOTE,
  COACH_TITLE_WORD,
  COACHES_LABEL,
  coachSongLabel,
  DASH_NOTE,
  DETAIL_LABEL,
  gamesWord,
  HEAD_COACH_ROLE,
  noResultText,
  ONE_RESULT_LABEL,
  SCORED_LABEL,
  SPORT_LABEL,
  STRIP_LABEL,
  seasonsAtMaccabiText,
  TITLE_LEGEND_LABEL,
} from "../labels";
import { libraryTile } from "../library/tile";
import type { CoverOf } from "../library/words";
import { playerNotes } from "../notes/placeholder";
import { photoOf } from "../player/photos";
import { resultLinks } from "../result-links";
import { links } from "../routes";
import { type BestGamesModel, bestGamesModel } from "./best-games";
import { coachColumns, recordCell, TEAM_COUNT } from "./columns";
import { coachMomentsModel } from "./moments";

export type CoachGamesModel = {
  /** The newest games. */
  first: GameRowModel[];
  total: number;
  /** Where the browser asks for every game; null: `first` has them all. */
  address: string | null;
  seasonsHref: string | null;
};

export type CoachModel = CareerModel & {
  /** false: one game only, so no career table (the titles card then shows at every width). */
  career: boolean;
  best: BestGamesModel | null;
  games: CoachGamesModel;
};

/** A date of death as written: the whole date, or only the year. */
function dateText(date: string | null): string | null {
  if (date === null) return null;
  return date.length === 4 ? date : hebrewDate(date);
}

function detailsOf(page: CoachPage, today: string): CareerModel["details"] {
  return detailsFrom([
    [COACH_DETAIL_LABEL.role, HEAD_COACH_ROLE],
    [DETAIL_LABEL.birthDate, birthText(page.birth_date, page.death_date, today)],
    [COACH_DETAIL_LABEL.deathDate, dateText(page.death_date)],
    [DETAIL_LABEL.birthPlace, placeText(page.birth_city, page.birth_country)],
  ]);
}

/** A coach of one game: its result and score; else his record. */
function stripOf(page: CoachPage, titles: number): Stat[] {
  const { sport, total } = page;
  const { record } = total;
  const titlesStat: Stat = { label: STRIP_LABEL.titles, value: { text: formatNumber(titles) } };
  const scored = (t: CoachTotals) =>
    `${formatNumber(t.record.scored)}:${formatNumber(t.record.conceded)}`;
  const forAgainst: Stat = {
    label: SCORED_LABEL[sport],
    value: { ...recordCell(total, scored), ltr: true },
  };
  if (record.games === 1) {
    const [only] = page.games;
    const words = only === undefined ? undefined : gameRow(only, sport).words;
    return [
      { label: ONE_RESULT_LABEL, value: recordCell(total, () => words ?? "") },
      forAgainst,
      titlesStat,
    ];
  }
  const wins = winsStat(record.wins, record.games);
  const to = resultLinks(record, { sport, coach: String(page.person.id) });
  const known = (label: string, count: number, href: string | null): Stat => ({
    label,
    href,
    value: recordCell(total, () => formatNumber(count)),
  });
  return [
    {
      label: wins.label,
      href: to.wins,
      value: {
        ...recordCell(
          total,
          () => `${formatNumber(record.wins)} (${percent(record.wins, record.games)}%)`,
        ),
        ltr: true,
      },
    },
    ...(sport === "football" ? [known(STRIP_LABEL.draws, record.draws, to.draws)] : []),
    known(STRIP_LABEL.losses, record.losses, to.losses),
    forAgainst,
    titlesStat,
  ];
}

export function coachModel(
  page: CoachPage,
  today: string,
  coverOf: CoverOf = () => null,
): CoachModel {
  const columns = coachColumns(page.sport);
  const titles = titlesOf(page.sport, page.titles, page.periods);
  const periodSeasons = periodSeasonsOf<CoachTotals>(page.sport, page.periods, columns);
  const kinds = kindRowsOf<CoachTotals>(page.kinds, columns);
  const opponents = opponentRowsOf<CoachTotals>(page.sport, page.opponents, columns);
  const total = cellsOf(columns, page.total);
  const { games, no_result } = page.total.record;
  const career = games > 1;

  // The table's own notes. The team columns are the last ones, after the record's.
  const cells = everyCell({ total, periodSeasons, kinds, opponents });
  const teamCount = TEAM_COUNT[page.sport];
  const team = teamCount === 0 ? [] : cells.map((row) => row.slice(-teamCount));
  const notes: string[] = [];
  if (career) {
    if (page.sport === "basketball" && (hasStar(team) || hasDash(team))) {
      notes.push(COACH_BASKETBALL_NOTE);
    } else {
      if (hasStar(team)) notes.push(COACH_FOOTBALL_NOTE);
      if (hasDash(cells)) notes.push(DASH_NOTE);
    }
    // The record's cells are starred for these games.
    if (no_result > 0) notes.push(`* ${noResultText(no_result)}`);
  }

  const seasonCount = page.periods.reduce((sum, p) => sum + p.seasons.length, 0);
  const sportLabel = SPORT_LABEL[page.sport];
  const first = page.games.slice(0, FIRST_GAMES).map((game) => gameRow(game, page.sport));
  return {
    pageTitle: `${page.person.name} · ${COACH_TITLE_WORD} ${sportLabel}`,
    photo: photoOf(page.person.id),
    other: otherCareerModel(page.person, "player", page.as_player),
    album: albumModel(page, coachSongLabel),
    library: page.library.map((row) => libraryTile(row, coverOf)),
    moments: coachMomentsModel(page),
    pageNotes: playerNotes([]),
    sport: page.sport,
    hero: {
      crumbs: [
        { key: "sport", label: sportLabel, href: links.sport(page.sport) },
        // Muted "(בקרוב)" until the list of coaches (T173).
        { key: "coaches", label: COACHES_LABEL, href: null },
      ],
      accent: seasonsAtMaccabiText(seasonCount),
      count: formatNumber(games),
      word: gamesWord(games),
      name: page.person.name,
      foreignName: null,
      icons: [],
      strip: stripOf(page, titles.count),
    },
    details: detailsOf(page, today),
    periods: periodsOf(page.periods),
    titles: titles.block,
    columns,
    total,
    periodSeasons,
    kinds,
    opponents,
    opponentsNote: opponentsNoteOf(page.opponents.length, page.opponent_count),
    legend: titles.count > 0 ? [{ key: "trophy", kind: "trophy", label: TITLE_LEGEND_LABEL }] : [],
    notes,
    firstColumn: CAREER_FIRST_COLUMN,
    // Basketball's 13 columns fit at 1280 only with less room at the sides.
    dense: page.sport === "basketball",
    career,
    best: bestGamesModel(page),
    games: {
      first,
      total: games,
      address: games > first.length ? `/api/coaches/${page.person.id}/games` : null,
      seasonsHref: links.sportsSeasons({ sport: page.sport }),
    },
  };
}
