// The parts of a `CareerModel` that both pages of a career build the same way (T29, T135), whatever
// a row's totals hold. The API sends seasons, periods and title years oldest first; the pages turn
// them round.

import type { PlayerPage, SeasonRef, Sport } from "../api/types";
import { formatNumber, hebrewDate, monthSpan, monthYear, percent } from "../format";
import {
  AT_MACCABI,
  KIND_LABEL,
  KIND_ORDER,
  opponentsNoteText,
  PERIOD_UNTIL_NOW,
  periodRowText,
  periodsCountText,
  STRIP_LABEL,
  titlesCountText,
} from "../labels";
import { links, opponentHref } from "../routes";
import { ageOn } from "../today";
import { type Cell, type ColumnDef, cellsOf, UNKNOWN_CELL } from "./columns";
import type {
  CareerModel,
  Detail,
  KindRow,
  OpponentRow,
  PeriodSeasons,
  SeasonGroup,
  Stat,
  TitleRow,
} from "./model";

type CompetitionIn<T> = { competition: { id: number; name: string }; total: T };
export type SeasonIn<T> = {
  season: SeasonRef;
  captain?: boolean;
  titles: number;
  total: T;
  competitions: CompetitionIn<T>[];
};
export type PeriodIn<T> = {
  first_game: string;
  last_game: string;
  current: boolean;
  total: T;
  seasons: SeasonIn<T>[];
};

/** When a period was, all its text needs. */
export type SpanIn = Pick<PeriodIn<unknown>, "first_game" | "last_game" | "current">;

const WRITTEN_DATE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_ONLY = /^\d{4}$/;

/** A birth date as written, with the age of someone alive and not over 100. */
export function birthText(
  birth: string | null,
  death: string | null,
  today: string,
): string | null {
  if (birth === null) return null;
  if (YEAR_ONLY.test(birth)) return birth;
  if (!WRITTEN_DATE.test(birth)) return null;
  const date = hebrewDate(birth);
  // One who has died, or one over 100, has no age: "(39)" would be a wrong claim.
  if (death !== null) return date;
  const age = ageOn(birth, today);
  return age === null || age > 100 ? date : `${date} (${age})`;
}

export function placeText(city: string | null, country: string | null): string | null {
  const place = [city, country].filter((part) => part !== null).join(", ");
  return place === "" ? null : place;
}

/** A detail the data lacks has no line at all, never "לא ידוע". */
export function detailsFrom(candidates: readonly [string, string | null][]): Detail[] {
  return candidates.flatMap(([label, value]) => (value === null ? [] : [{ label, value }]));
}

/** "ספטמבר 1996 – מאי 2011", or "... – היום" for one still at Maccabi. */
function spanText(period: SpanIn): string {
  return period.current
    ? `${monthSpan(period.first_game, period.first_game)} – ${PERIOD_UNTIL_NOW}`
    : monthSpan(period.first_game, period.last_game);
}

/** "10.2009 – 04.2013": numeric months, so three pills fit a line. */
function pillText(period: SpanIn): { text: string; ltr: boolean } {
  const end = period.current ? PERIOD_UNTIL_NOW : monthYear(period.last_game);
  return { text: `${monthYear(period.first_game)} – ${end}`, ltr: !period.current };
}

export function periodsOf(periods: readonly SpanIn[]): CareerModel["periods"] {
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
export function yearsText(period: SpanIn): { text: string; ltr: boolean } {
  const first = period.first_game.slice(0, 4);
  const last = period.last_game.slice(0, 4);
  if (period.current) return { text: `${first} – ${PERIOD_UNTIL_NOW}`, ltr: false };
  return { text: first === last ? first : `${first}–${last}`, ltr: true };
}

export function winsStat(wins: number, games: number): Stat {
  return {
    label: STRIP_LABEL.wins,
    value: { text: `${formatNumber(wins)} (${percent(wins, games)}%)`, ltr: true },
  };
}

/** A title's seasons come as labels; each is one of the career's seasons, which has the slug. */
export function titlesOf(
  sport: Sport,
  titles: PlayerPage["titles"],
  periods: readonly PeriodIn<unknown>[],
): { count: number; block: CareerModel["titles"] } {
  const count = titles.reduce((sum, group) => sum + group.seasons.length, 0);
  if (count === 0) return { count, block: null };
  const slugs = new Map(
    periods.flatMap((period) =>
      period.seasons.map(({ season }) => [season.label, season.slug] as const),
    ),
  );
  const rows: TitleRow[] = titles.map((group) => ({
    key: `${group.title}|${group.name}`,
    count: group.seasons.length > 1 ? group.seasons.length : null,
    name: group.name,
    seasons: group.seasons.map((label) => {
      const slug = slugs.get(label);
      return { label, href: slug === undefined ? null : links.season(sport, slug) };
    }),
  }));
  return { count, block: { heading: titlesCountText(count), rows } };
}

function seasonGroup<T>(
  sport: Sport,
  season: SeasonIn<T>,
  columns: readonly ColumnDef<T>[],
  open: boolean,
): SeasonGroup {
  return {
    key: `season-${season.season.id}`,
    label: season.season.label,
    href: links.season(sport, season.season.slug),
    captain: season.captain === true,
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
export function periodSeasonsOf<T>(
  sport: Sport,
  periods: readonly PeriodIn<T>[],
  columns: readonly ColumnDef<T>[],
): PeriodSeasons[] {
  const several = periods.length > 1;
  const last = periods.length - 1;
  return periods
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
          .map((season, at) => seasonGroup(sport, season, columns, i === last && at === 0)),
      };
    })
    .reverse();
}

export function kindRowsOf<T>(
  kinds: readonly { kind: string; total: T; competitions: CompetitionIn<T>[] }[],
  columns: readonly ColumnDef<T>[],
): KindRow[] {
  return KIND_ORDER.flatMap((kind) => {
    const row = kinds.find((k) => k.kind === kind);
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
}

export function opponentRowsOf<T>(
  sport: Sport,
  opponents: readonly { opponent: { id: number; name: string }; total: T }[],
  columns: readonly ColumnDef<T>[],
): OpponentRow[] {
  return opponents.map((o) => ({
    key: `opponent-${o.opponent.id}`,
    label: o.opponent.name,
    href: opponentHref(sport, o.opponent),
    cells: cellsOf(columns, o.total),
  }));
}

/** "15 היריבות ... מתוך 80", when the table lists only some. */
export function opponentsNoteOf(shown: number, all: number): string | null {
  return all > shown ? opponentsNoteText(shown, all) : null;
}

/** Every cell of the table's three views. */
export function everyCell(
  model: Pick<CareerModel, "total" | "periodSeasons" | "kinds" | "opponents">,
): Cell[][] {
  const seasons = model.periodSeasons.flatMap((group) => group.seasons);
  return [
    model.total,
    ...model.periodSeasons.flatMap(({ period }) => (period === null ? [] : [period.cells])),
    ...seasons.map((season) => season.cells),
    ...seasons.flatMap((season) => season.rows.map((row) => row.cells)),
    ...model.kinds.flatMap((k) => [k.cells, ...k.rows.map((r) => r.cells)]),
    ...model.opponents.map((o) => o.cells),
  ];
}

export function hasDash(cells: Cell[][]): boolean {
  return cells.some((row) => row.some((cell) => cell.text === UNKNOWN_CELL.text));
}

export function hasStar(cells: Cell[][]): boolean {
  return cells.some((row) => row.some((cell) => cell.star === true));
}
