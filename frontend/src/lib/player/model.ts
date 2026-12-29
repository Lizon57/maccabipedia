// What the player page shows, as data (T29, D91). The API sends seasons, periods and title years
// oldest first; the page turns them round. Hebrew words come from `labels.ts`; strings only, no
// `Date`. `today` is Israel's date, asked for once by the page.

import type { CareerTotals, PlayerPage, PlayerPeriod, PlayerSeason, Sport } from "../api/types";
import type { CrumbItem } from "../crumbs";
import { formatNumber, hebrewDate, monthSpan, monthYear, percent } from "../format";
import { heightView } from "../height";
import {
  ALL_PLAYERS_LABEL,
  AT_MACCABI,
  appearancesWord,
  BASKETBALL_PARTIAL_NOTE,
  CAREER_FIRST_COLUMN,
  DASH_NOTE,
  DETAIL_LABEL,
  FOOT_LABEL,
  FOOTBALL_STAR_NOTE,
  ICON_LABEL,
  KIND_LABEL,
  KIND_ORDER,
  opponentsNoteText,
  PERIOD_UNTIL_NOW,
  POINTS_STAR_NOTE,
  POSITION_ONE_LABEL,
  periodRowText,
  periodsCountText,
  SPORT_LABEL,
  STRIP_LABEL,
  seasonsAtMaccabiText,
  TITLE_LEGEND_LABEL,
  titlesCountText,
} from "../labels";
import { ICON_ORDER, type IconKind, type LegendItem } from "../legend";
import type { PageNotesModel } from "../notes/notes";
import { playerNotes } from "../notes/placeholder";
import { links, opponentHref } from "../routes";
import { ageOn } from "../today";
import { type AlbumModel, albumModel } from "./album";
import {
  type Cell,
  type ColumnDef,
  cellsOf,
  isGoalkeeper,
  perGameCell,
  playerColumns,
  scoredCell,
  UNKNOWN_CELL,
} from "./columns";
import { type MomentsModel, momentsModel } from "./moments";
import type { PlayerPhoto } from "./photo";
import { photoOf } from "./photos";

/** A fact of the strip or the details; one with a null value is not known, and does not show. */
export type Stat = { label: string; value: Cell | null };
export type Detail = { label: string; value: string };

export type SubRow = { key: string; label: string; cells: Cell[] };

export type PeriodRow = {
  key: string;
  /** "תקופה שנייה". */
  label: string;
  /** "2022–2025" (read left to right) or "2019 – היום". */
  years: string;
  yearsLtr: boolean;
  cells: Cell[];
};

export type SeasonGroup = {
  key: string;
  label: string;
  /** null: no page to lead to. */
  href: string | null;
  captain: boolean;
  /** Titles of the season: a trophy each. */
  titles: number;
  /** The newest season starts open. */
  open: boolean;
  cells: Cell[];
  rows: SubRow[];
};

/** The seasons under their period; one group with no period for a player of one spell. */
export type PeriodSeasons = { period: PeriodRow | null; seasons: SeasonGroup[] };

export type KindRow = {
  key: string;
  kind: (typeof KIND_ORDER)[number];
  label: string;
  cells: Cell[];
  rows: SubRow[];
};

/** `href` null: a season that is not one of his periods' (none today), plain text. */
export type TitleSeason = { label: string; href: string | null };
export type TitleRow = { key: string; count: number | null; name: string; seasons: TitleSeason[] };

export type PlayerModel = {
  pageTitle: string;
  /** null when we hold no photo of him. */
  photo: PlayerPhoto | null;
  /** The song and album tiles (T51); null when he has none. */
  album: AlbumModel | null;
  /** His high points (T92); null when there is none. */
  moments: MomentsModel | null;
  sport: Sport;
  hero: {
    crumbs: CrumbItem[];
    accent: string;
    count: string;
    word: string;
    name: string;
    foreignName: string | null;
    icons: IconKind[];
    strip: Stat[];
  };
  details: Detail[];
  /** `ltr`: all digits (a finished span), read left to right; "... – היום" is not. */
  periods: { label: string; items: { text: string; ltr: boolean }[]; several: boolean };
  titles: { heading: string; rows: TitleRow[] } | null;
  columns: ColumnDef[];
  total: Cell[];
  periodSeasons: PeriodSeasons[];
  kinds: KindRow[];
  opponents: { key: string; label: string; href: string | null; cells: Cell[] }[];
  opponentsNote: string | null;
  legend: LegendItem[];
  /** The footnotes under the table, only those that apply. */
  notes: string[];
  firstColumn: typeof CAREER_FIRST_COLUMN;
  /** The numbered notes (T103), and where each number stands. */
  pageNotes: PageNotesModel;
};

const WRITTEN_DATE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_ONLY = /^\d{4}$/;

function birthText(page: PlayerPage, today: string): string | null {
  const birth = page.birth_date;
  if (birth === null) return null;
  if (YEAR_ONLY.test(birth)) return birth;
  if (!WRITTEN_DATE.test(birth)) return null;
  const date = hebrewDate(birth);
  // A player who has died, or one over 100, has no age: "(39)" would be a wrong claim.
  if (page.death_date !== null) return date;
  const age = ageOn(birth, today);
  return age === null || age > 100 ? date : `${date} (${age})`;
}

function heightText(cm: number | null): string | null {
  const height = heightView(cm);
  return height === null ? null : `${height.value} ${height.unit}`;
}

function detailsOf(page: PlayerPage, today: string): Detail[] {
  const place = [page.birth_city, page.birth_country].filter((part) => part !== null).join(", ");
  const candidates: [string, string | null][] = [
    [DETAIL_LABEL.position, page.position === null ? null : POSITION_ONE_LABEL[page.position]],
    [DETAIL_LABEL.birthDate, birthText(page, today)],
    [DETAIL_LABEL.birthPlace, place === "" ? null : place],
    [DETAIL_LABEL.height, heightText(page.height_cm)],
    [DETAIL_LABEL.foot, page.foot === null ? null : FOOT_LABEL[page.foot]],
    [
      page.numbers.length > 1 ? DETAIL_LABEL.numbers : DETAIL_LABEL.number,
      page.numbers.length === 0 ? null : page.numbers.join(", "),
    ],
  ];
  // A detail the data lacks has no line at all, never "לא ידוע".
  return candidates.flatMap(([label, value]) => (value === null ? [] : [{ label, value }]));
}

/** "ספטמבר 1996 – מאי 2011", or "... – היום" for a player still at Maccabi. */
function spanText(period: PlayerPeriod): string {
  return period.current
    ? `${monthSpan(period.first_game, period.first_game)} – ${PERIOD_UNTIL_NOW}`
    : monthSpan(period.first_game, period.last_game);
}

/** "10.2009 – 04.2013": numeric months, so three pills fit a line. */
function pillText(period: PlayerPeriod): { text: string; ltr: boolean } {
  const end = period.current ? PERIOD_UNTIL_NOW : monthYear(period.last_game);
  return { text: `${monthYear(period.first_game)} – ${end}`, ltr: !period.current };
}

function periodsOf(periods: PlayerPeriod[]): PlayerModel["periods"] {
  if (periods.length === 1 && periods[0] !== undefined) {
    return {
      label: AT_MACCABI,
      items: [{ text: spanText(periods[0]), ltr: false }],
      several: false,
    };
  }
  return { label: periodsCountText(periods.length), items: periods.map(pillText), several: true };
}

/** "2022–2025": the years of the first and last game ("2015" for one year). */
function yearsText(period: PlayerPeriod): { text: string; ltr: boolean } {
  const first = period.first_game.slice(0, 4);
  const last = period.last_game.slice(0, 4);
  if (period.current) return { text: `${first} – ${PERIOD_UNTIL_NOW}`, ltr: false };
  return { text: first === last ? first : `${first}–${last}`, ltr: true };
}

function winsStat(total: CareerTotals): Stat {
  return {
    label: STRIP_LABEL.wins,
    value: {
      text: `${formatNumber(total.wins)} (${percent(total.wins, total.games)}%)`,
      ltr: true,
    },
  };
}

function stripOf(page: PlayerPage, titles: number): Stat[] {
  const { sport, total } = page;
  const plain = (n: number | null | undefined): Cell | null =>
    n === null || n === undefined ? null : { text: formatNumber(n) };
  const wins = winsStat(total);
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

/** A title's seasons come as labels; each is one of the seasons he played, which has the slug. */
function titleRowsOf(page: PlayerPage): TitleRow[] {
  const slugs = new Map(
    page.periods.flatMap((period) =>
      period.seasons.map(({ season }) => [season.label, season.slug] as const),
    ),
  );
  return page.titles.map((group) => ({
    key: `${group.title}|${group.name}`,
    count: group.seasons.length > 1 ? group.seasons.length : null,
    name: group.name,
    seasons: group.seasons.map((label) => {
      const slug = slugs.get(label);
      return { label, href: slug === undefined ? null : links.season(page.sport, slug) };
    }),
  }));
}

function seasonGroup(
  sport: Sport,
  season: PlayerSeason,
  columns: ColumnDef[],
  open: boolean,
): SeasonGroup {
  return {
    key: `season-${season.season.id}`,
    label: season.season.label,
    href: links.season(sport, season.season.slug),
    captain: season.captain,
    titles: season.titles,
    open,
    cells: cellsOf(columns, season.total),
    rows: season.competitions.map((c) => ({
      key: `season-${season.season.id}-${c.competition.id}`,
      label: c.competition.name,
      cells: cellsOf(columns, c.total),
    })),
  };
}

/** Newest period first; inside each its seasons newest first. A period has a row of its own when
 * there are several. The very newest season starts open. */
function periodSeasonsOf(page: PlayerPage, columns: ColumnDef[]): PeriodSeasons[] {
  const several = page.periods.length > 1;
  const last = page.periods.length - 1;
  return page.periods
    .map((period, i): PeriodSeasons => {
      const years = yearsText(period);
      return {
        period: several
          ? {
              key: `period-${i}`,
              label: periodRowText(i),
              years: years.text,
              yearsLtr: years.ltr,
              cells: cellsOf(columns, period.total),
            }
          : null,
        seasons: [...period.seasons]
          .reverse()
          .map((season, at) => seasonGroup(page.sport, season, columns, i === last && at === 0)),
      };
    })
    .reverse();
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

function hasDash(cells: Cell[][]): boolean {
  return cells.some((row) => row.some((cell) => cell.text === UNKNOWN_CELL.text));
}

function hasStar(cells: Cell[][]): boolean {
  return cells.some((row) => row.some((cell) => cell.star === true));
}

export function playerModel(page: PlayerPage, today: string): PlayerModel {
  const columns = playerColumns(page.sport, isGoalkeeper(page));
  const titleCount = page.titles.reduce((sum, group) => sum + group.seasons.length, 0);
  const periodSeasons = periodSeasonsOf(page, columns);
  const seasons = periodSeasons.flatMap((group) => group.seasons);
  const kinds = KIND_ORDER.flatMap((kind) => {
    const row = page.kinds.find((k) => k.kind === kind);
    if (row === undefined) return [];
    return [
      {
        key: `kind-${kind}`,
        kind,
        label: KIND_LABEL[kind],
        cells: cellsOf(columns, row.total),
        rows: row.competitions.map((c) => ({
          key: `kind-${kind}-${c.competition.id}`,
          label: c.competition.name,
          cells: cellsOf(columns, c.total),
        })),
      },
    ];
  });
  const opponents = page.opponents.map((o) => ({
    key: `opponent-${o.opponent.id}`,
    label: o.opponent.name,
    href: opponentHref(page.sport, o.opponent),
    cells: cellsOf(columns, o.total),
  }));
  const total = cellsOf(columns, page.total);
  const everyCell = [
    total,
    ...periodSeasons.flatMap(({ period }) => (period === null ? [] : [period.cells])),
    ...seasons.map((season) => season.cells),
    ...seasons.flatMap((season) => season.rows.map((row) => row.cells)),
    ...kinds.flatMap((k) => [k.cells, ...k.rows.map((r) => r.cells)]),
    ...opponents.map((o) => o.cells),
  ];
  const notes: string[] = [];
  if (hasStar(everyCell))
    notes.push(page.sport === "football" ? FOOTBALL_STAR_NOTE : POINTS_STAR_NOTE);
  // A "–" is a number not known: said once, when the table has one. Basketball's own note says
  // it too, when it shows.
  const basketballNote = page.total.basketball?.partial === true;
  if (!basketballNote && hasDash(everyCell)) notes.push(DASH_NOTE);
  if (basketballNote) notes.push(BASKETBALL_PARTIAL_NOTE);
  const seasonCount = page.periods.reduce((sum, p) => sum + p.seasons.length, 0);
  const sportLabel = SPORT_LABEL[page.sport];
  return {
    pageTitle: `${page.person.name} · ${sportLabel}`,
    photo: photoOf(page.person.id),
    album: albumModel(page),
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
      strip: stripOf(page, titleCount),
    },
    details: detailsOf(page, today),
    periods: periodsOf(page.periods),
    titles:
      titleCount === 0 ? null : { heading: titlesCountText(titleCount), rows: titleRowsOf(page) },
    columns,
    total,
    periodSeasons,
    kinds,
    opponents,
    opponentsNote:
      page.opponent_count > page.opponents.length
        ? opponentsNoteText(page.opponents.length, page.opponent_count)
        : null,
    legend: legendOf(page, titleCount),
    notes,
    firstColumn: CAREER_FIRST_COLUMN,
  };
}
