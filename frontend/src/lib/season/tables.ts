// The season's tables as data (T78): the API's `SeasonTable`s (at most seven rows each, never the
// whole table) into tabs, a strip, a pill, headings among the rows and ready-made cells. Pure.
import type {
  CompetitionRef,
  SeasonGames,
  TableColumnName,
  TableGroup,
  TableRow,
} from "../api/types";
import { formatNumber } from "../format";
import {
  TABLE_GROUP_LABEL,
  TABLE_LEAGUE_STAGE,
  TABLE_PLAY_IN,
  TABLE_PLAYOFF,
  TABLE_REGULAR_SEASON,
  TABLES_TITLE,
  type TableColumnWords,
  tableColumnWords,
  tablePlaceText,
} from "../labels";
import { links } from "../routes";
import { tablePanelId } from "./section-ids";

/** The minus sign is U+2212, as everywhere else in the site. */
const MINUS = "\u2212";

export type TableCell = {
  /** The number as shown; null: the wiki has none ("–" on the page, "לא ידוע" for a reader). */
  text: string | null;
};

export type TableColumnModel = TableColumnWords & {
  key: TableColumnName;
  /** The column the phone drops (the goals, baskets or small points ratio). */
  phoneHidden: boolean;
};

export type TableRowModel = {
  /** Unique in its table. */
  key: string;
  place: number;
  name: string;
  /** The opponent page, or null: plain text. */
  href: string | null;
  maccabi: boolean;
  cells: TableCell[];
};

export type TableGroupModel = {
  key: string;
  /** The heading above the rows; null: the rows before the first heading. */
  heading: string | null;
  rows: TableRowModel[];
};

export type TableModel = {
  /** The tab's name. */
  tabLabel: string;
  /** The table's accessible name: the competition, then the stage, each once. */
  caption: string;
  panelId: string;
  /** The navy strip's text. */
  strip: string;
  /** The yellow pill: "מקום 1 מתוך 14". */
  pill: string;
  columns: TableColumnModel[];
  groups: TableGroupModel[];
  notes: string[];
};

export type TablesModel = {
  title: string;
  /** False: one table, so no tab list. */
  tabs: boolean;
  tables: TableModel[];
};

function plain(value: number | null): string | null {
  return value === null ? null : formatNumber(value);
}

function signed(value: number | null): string | null {
  if (value === null) return null;
  if (value === 0) return "0";
  return value > 0 ? `+${formatNumber(value)}` : `${MINUS}${formatNumber(-value)}`;
}

/** "86:36": a tally, not a game's result, so each side gets the thousands comma. */
function ratio(left: number | null, right: number | null): string | null {
  return left === null || right === null ? null : `${formatNumber(left)}:${formatNumber(right)}`;
}

const VALUE: Record<TableColumnName, (row: TableRow) => string | null> = {
  played: (row) => plain(row.played),
  won: (row) => plain(row.won),
  drawn: (row) => plain(row.drawn),
  lost: (row) => plain(row.lost),
  sets: (row) => ratio(row.sets_won, row.sets_lost),
  scored: (row) => ratio(row.scored, row.conceded),
  difference: (row) => signed(row.difference),
  points: (row) => plain(row.points),
};

function headingText(group: TableGroup, finished: boolean): string {
  if (group.kind === "playoff") return group.name ?? TABLE_PLAYOFF;
  if (group.kind === "play_in") return group.name ?? TABLE_PLAY_IN;
  const words = TABLE_GROUP_LABEL[group.kind];
  return finished ? words.done : words.running;
}

/** The strip's words: the stage, or the table's kind when it has none: "העונה הסדירה" is the
 * European wording, every other plain table is "טבלת הליגה" (also an emergency league). With no
 * tabs the strip names the competition too, unless it is a league's own table. */
function stripText(
  stage: string | null,
  kind: CompetitionRef["kind"],
  competition: string,
  tabs: boolean,
): string {
  const european = kind === "international";
  const base = stage ?? (european ? TABLE_REGULAR_SEASON : TABLE_LEAGUE_STAGE);
  const own = kind === "league" || (stage === null && !european);
  return tabs || own ? base : `${competition}, ${base}`;
}

export function tablesModel(data: SeasonGames): TablesModel | null {
  const given = data.tables;
  if (given.length === 0) return null;
  const tabs = given.length > 1;
  const seen = new Set<number>();
  const tables = given.map((table, index): TableModel => {
    // A competition's first table carries its name; a later one of the same is told by its stage.
    const later = seen.has(table.competition.id);
    seen.add(table.competition.id);
    const columns = table.columns.map((key) => ({
      key,
      ...tableColumnWords(key, data.sport),
      phoneHidden: key === "scored",
    }));
    const headings = new Map(table.groups.map((g) => [g.row, headingText(g, table.finished)]));
    const groups: TableGroupModel[] = [];
    table.rows.forEach((row, at) => {
      const heading = headings.get(at) ?? null;
      let group = groups.at(-1);
      if (group === undefined || heading !== null) {
        group = { key: `${index}-${at}`, heading, rows: [] };
        groups.push(group);
      }
      group.rows.push({
        key: `${index}-${row.place}`,
        place: row.place,
        name: row.name,
        href: row.opponent_id === null ? null : links.opponent(data.sport, row.opponent_id),
        maccabi: row.maccabi,
        cells: columns.map(({ key }) => ({ text: VALUE[key](row) })),
      });
    });
    return {
      tabLabel: later && table.stage !== null ? table.stage : table.competition.name,
      panelId: tablePanelId(index),
      caption:
        table.stage === null ? table.competition.name : `${table.competition.name}, ${table.stage}`,
      strip: stripText(table.stage, table.competition.kind, table.competition.name, tabs),
      pill: tablePlaceText(table.place, table.total),
      columns,
      groups,
      notes: table.notes,
    };
  });
  return { title: TABLES_TITLE, tabs, tables };
}
