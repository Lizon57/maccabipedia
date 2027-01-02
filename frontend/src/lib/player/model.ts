// What the player page shows, as data (T29, D91): a `CareerModel` with the player's own columns,
// strip, details and icons. Hebrew words come from `labels.ts`; strings only, no `Date`. `today`
// is Israel's date, asked for once by the page.

import type { CareerTotals, PlayerPage } from "../api/types";
import { albumModel } from "../career/album";
import { type Cell, cellsOf } from "../career/columns";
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
import { formatNumber } from "../format";
import { heightView } from "../height";
import {
  ALL_PLAYERS_LABEL,
  appearancesWord,
  BASKETBALL_PARTIAL_NOTE,
  CAREER_FIRST_COLUMN,
  DASH_NOTE,
  DETAIL_LABEL,
  FOOT_LABEL,
  FOOTBALL_STAR_NOTE,
  ICON_LABEL,
  POINTS_STAR_NOTE,
  POSITION_ONE_LABEL,
  SPORT_LABEL,
  STRIP_LABEL,
  seasonsAtMaccabiText,
  TITLE_LEGEND_LABEL,
} from "../labels";
import { ICON_ORDER, type IconKind, type LegendItem } from "../legend";
import { libraryTile } from "../library/tile";
import type { CoverOf } from "../library/words";
import { playerNotes } from "../notes/placeholder";
import { links } from "../routes";
import { isGoalkeeper, perGameCell, playerColumns, scoredCell } from "./columns";
import { momentsModel } from "./moments";
import { photoOf } from "./photos";

export type PlayerModel = CareerModel;

function heightText(cm: number | null): string | null {
  const height = heightView(cm);
  return height === null ? null : `${height.value} ${height.unit}`;
}

function detailsOf(page: PlayerPage, today: string): PlayerModel["details"] {
  return detailsFrom([
    [DETAIL_LABEL.position, page.position === null ? null : POSITION_ONE_LABEL[page.position]],
    [DETAIL_LABEL.birthDate, birthText(page.birth_date, page.death_date, today)],
    [DETAIL_LABEL.birthPlace, placeText(page.birth_city, page.birth_country)],
    [DETAIL_LABEL.height, heightText(page.height_cm)],
    [DETAIL_LABEL.foot, page.foot === null ? null : FOOT_LABEL[page.foot]],
    [
      page.numbers.length > 1 ? DETAIL_LABEL.numbers : DETAIL_LABEL.number,
      page.numbers.length === 0 ? null : page.numbers.join(", "),
    ],
  ]);
}

function stripOf(page: PlayerPage, titles: number): Stat[] {
  const { sport, total } = page;
  const plain = (n: number | null | undefined): Cell | null =>
    n === null || n === undefined ? null : { text: formatNumber(n) };
  const wins = winsStat(total.wins, total.games);
  const titlesStat: Stat = { label: STRIP_LABEL.titles, value: { text: String(titles) } };
  if (sport === "football") {
    const football = total.football;
    const assists: Stat = {
      label: STRIP_LABEL.assists,
      value:
        football?.assists === null || football?.assists === undefined
          ? null
          : { text: formatNumber(football.assists), star: football.assist_games < total.games },
    };
    if (isGoalkeeper(page)) {
      return [
        { label: STRIP_LABEL.cleanSheets, value: plain(football?.clean_sheets) },
        { label: STRIP_LABEL.starts, value: plain(football?.starts) },
        assists,
        wins,
        titlesStat,
      ];
    }
    return [
      { label: STRIP_LABEL.goals, value: total.scored === null ? null : scoredCell(total) },
      {
        label: STRIP_LABEL.goalsPerGame,
        value: total.scored === null ? null : perGameCell(sport, total),
      },
      assists,
      wins,
      titlesStat,
    ];
  }
  const points: Stat = {
    label: STRIP_LABEL.points,
    value: total.scored === null ? null : scoredCell(total),
  };
  const perGame: Stat = {
    label: STRIP_LABEL.pointsPerGame,
    value: total.scored === null ? null : perGameCell(sport, total),
  };
  if (sport === "basketball") {
    return [
      points,
      perGame,
      { label: STRIP_LABEL.basketAssists, value: plain(total.basketball?.assists) },
      wins,
      titlesStat,
    ];
  }
  return [
    points,
    perGame,
    { label: STRIP_LABEL.best, value: plain(total.volleyball?.best) },
    wins,
    titlesStat,
  ];
}

/** The profile icons he has, in the order of every list. */
function iconsOf(page: PlayerPage): IconKind[] {
  const has: Record<IconKind, boolean> = {
    captain: page.captain,
    home: page.home_player,
    naturalized: page.naturalized,
    foreign: page.foreign,
  };
  return ICON_ORDER.filter((kind) => has[kind]);
}

function legendOf(page: PlayerPage, titles: number): LegendItem[] {
  const items: LegendItem[] = iconsOf(page).map((kind) => ({
    key: kind,
    kind: "icon",
    icon: kind,
    label: ICON_LABEL[kind],
  }));
  if (titles > 0) items.push({ key: "trophy", kind: "trophy", label: TITLE_LEGEND_LABEL });
  return items;
}

export function playerModel(
  page: PlayerPage,
  today: string,
  coverOf: CoverOf = () => null,
): PlayerModel {
  const columns = playerColumns(page.sport, isGoalkeeper(page));
  const titles = titlesOf(page.sport, page.titles, page.periods);
  const periodSeasons = periodSeasonsOf<CareerTotals>(page.sport, page.periods, columns);
  const kinds = kindRowsOf<CareerTotals>(page.kinds, columns);
  const opponents = opponentRowsOf<CareerTotals>(page.sport, page.opponents, columns);
  const total = cellsOf(columns, page.total);
  const cells = everyCell({ total, periodSeasons, kinds, opponents });
  const notes: string[] = [];
  if (hasStar(cells)) notes.push(page.sport === "football" ? FOOTBALL_STAR_NOTE : POINTS_STAR_NOTE);
  // A "–" is a number not known: said once, when the table has one. Basketball's own note says
  // it too, when it shows.
  const basketballNote = page.total.basketball?.partial === true;
  if (!basketballNote && hasDash(cells)) notes.push(DASH_NOTE);
  if (basketballNote) notes.push(BASKETBALL_PARTIAL_NOTE);
  const seasonCount = page.periods.reduce((sum, p) => sum + p.seasons.length, 0);
  const sportLabel = SPORT_LABEL[page.sport];
  return {
    pageTitle: `${page.person.name} · ${sportLabel}`,
    photo: photoOf(page.person.id),
    other: otherCareerModel(page.person, "coach", page.as_coach),
    album: albumModel(page),
    library: page.library.map((row) => libraryTile(row, coverOf)),
    moments: momentsModel(page),
    pageNotes: playerNotes(periodSeasons),
    sport: page.sport,
    hero: {
      crumbs: [
        { key: "sport", label: sportLabel, href: null },
        {
          key: "players",
          label: ALL_PLAYERS_LABEL,
          href: links.players({ sport: page.sport, tab: "all" }),
        },
      ],
      accent: seasonsAtMaccabiText(seasonCount),
      count: formatNumber(page.total.games),
      word: appearancesWord(page.total.games),
      name: page.person.name,
      foreignName: page.foreign_name,
      icons: iconsOf(page),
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
    legend: legendOf(page, titles.count),
    notes,
    firstColumn: CAREER_FIRST_COLUMN,
  };
}
