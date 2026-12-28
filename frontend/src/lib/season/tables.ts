// The season's tables as data (T78, T96): the API's whole `SeasonTable`s into tabs, a strip, a
// pill, headings among the rows, ready-made cells and the window a closed table shows. Pure.
import type {
  CompetitionRef,
  SeasonGames,
  Sport,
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
import { tablePanelId } from "./section-ids";

/** The minus sign is U+2212, as everywhere else in the site. */
const MINUS = "\u2212";

/** A space that never breaks the line, on both sides of the colon in "1,586 : 1,728". */
const GAP = "\u00a0";

export type TableColumnModel = TableColumnWords & {
  key: TableColumnName;
  /** The column the phone drops (the goals, baskets or small points ratio). */
  phoneHidden: boolean;
};

/** A row, small on purpose: every row of every table travels to the browser. Its cells are the
 * numbers as shown, by column; a null one is unknown ("–" on the page, "לא ידוע" for a reader). */
export type TableRowData = [
  place: number,
  name: string,
  opponentId: number | null,
  cells: (string | null)[],
];

export type TableGroupModel = {
  /** Index in the whole table of the group's first row: the group's key. */
  start: number;
  /** The heading above the rows; null: the rows before the first heading. */
  heading: string | null;
  /** The teams going down: a red line stands for the heading, which only a screen reader is told. */
  relegated?: true;
  rows: TableRowData[];
};

/** A group as drawn: `from` is the index in the whole table of the first row it holds. */
export type ShownGroup = TableGroupModel & { from: number };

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
  sport: Sport;
  columns: TableColumnModel[];
  /** The whole table. */
  groups: TableGroupModel[];
  /** Index of Maccabi's row in the whole table. */
  maccabi: number;
  /** The rows a closed table shows, as [start, stop) of the whole table. */
  window: [number, number];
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
function ratio(left: number | null, right: number | null, gap = ""): string | null {
  if (left === null || right === null) return null;
  return `${formatNumber(left)}${gap}:${gap}${formatNumber(right)}`;
}

const VALUE: Record<TableColumnName, (row: TableRow, sport: Sport) => string | null> = {
  played: (row) => plain(row.played),
  won: (row) => plain(row.won),
  drawn: (row) => plain(row.drawn),
  lost: (row) => plain(row.lost),
  sets: (row) => ratio(row.sets_won, row.sets_lost),
  // Baskets and small points run to four digits a side: the colon gets air, in every row alike.
  scored: (row, sport) => ratio(row.scored, row.conceded, sport === "football" ? "" : GAP),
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

/** The groups cut to the rows ``[start, stop)`` of the whole table, empty ones dropped: a window
 * that starts inside a group keeps its heading, which so stands on top. */
export function windowGroups(
  groups: readonly TableGroupModel[],
  start: number,
  stop: number,
): ShownGroup[] {
  return groups.flatMap((group) => {
    const from = Math.max(group.start, start);
    const rows = group.rows.slice(from - group.start, Math.max(stop - group.start, 0));
    return rows.length === 0 ? [] : [{ ...group, from, rows }];
  });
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
    const given = new Map(table.groups.map((g) => [g.row, g]));
    const groups: TableGroupModel[] = [];
    table.rows.forEach((row, at) => {
      const starts = given.get(at);
      let group = groups.at(-1);
      if (group === undefined || starts !== undefined) {
        const heading = starts === undefined ? null : headingText(starts, table.finished);
        group = { start: at, heading, rows: [] };
        if (starts?.kind === "relegated") group.relegated = true;
        groups.push(group);
      }
      const cells = columns.map(({ key }) => VALUE[key](row, data.sport));
      group.rows.push([row.place, row.name, row.opponent_id, cells]);
    });
    return {
      tabLabel: later && table.stage !== null ? table.stage : table.competition.name,
      panelId: tablePanelId(index),
      caption:
        table.stage === null ? table.competition.name : `${table.competition.name}, ${table.stage}`,
      strip: stripText(table.stage, table.competition.kind, table.competition.name, tabs),
      pill: tablePlaceText(table.place, table.total),
      sport: data.sport,
      columns,
      groups,
      maccabi: table.rows.findIndex((row) => row.maccabi),
      window: [table.window.start, table.window.stop],
      notes: table.notes,
    };
  });
  return { title: TABLES_TITLE, tabs, tables };
}
