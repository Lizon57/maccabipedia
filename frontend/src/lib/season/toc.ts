// The season page's table of contents as data (T38). Built from the finished squad and games
// models, so its names and counts are the page's own and cannot drift. Pure.
import {
  COLLECT_TITLE,
  GAMES_TITLE,
  gamesText,
  TOC_COLLECT_SHORT,
  TOC_GAMES_SHORT,
  TOC_LEADERS_SHORT,
  TOC_NUMBERS_SHORT,
  TOC_SQUAD_SHORT,
  TOC_STAFF_LABEL,
  TOC_TABLES_SHORT,
} from "../labels";
import type { LeadersModel } from "../leaders";
import { MIN_TOC_PLACES, placesOf, type TocEntry, type TocPart } from "../page-toc";
import type { KindTab } from "./games";
import type { NumbersModel } from "./numbers";
import {
  COLLECT_HEADING,
  GAMES_HEADING,
  kindPanelId,
  LEADERS_HEADING,
  NUMBERS_HEADING,
  positionHeadingId,
  SQUAD_HEADING,
  STAFF_HEADING,
  TABLES_HEADING,
} from "./section-ids";
import type { SquadModel } from "./squad";
import type { TablesModel } from "./tables";

function squadPart(squad: SquadModel): TocPart | null {
  const entries: TocEntry[] = [];
  if (squad.staff !== null) {
    entries.push({ id: STAFF_HEADING, label: TOC_STAFF_LABEL, count: null });
  }
  for (const row of squad.rows) {
    const value = row.cards.length + (row.few?.items.length ?? 0);
    entries.push({
      id: positionHeadingId(row.key),
      label: row.title,
      count: { value, text: row.count.full },
    });
  }
  if (entries.length === 0) return null;
  return { id: SQUAD_HEADING, label: squad.title, short: TOC_SQUAD_SHORT, entries };
}

/** The leaders stand alone: one place, at its own heading (its tabs are not entries). */
function leadersPart(leaders: LeadersModel): TocPart {
  return { id: LEADERS_HEADING, label: leaders.title, short: TOC_LEADERS_SHORT, entries: [] };
}

/** The numbers stand alone: one place at their heading; their tabs are not entries. */
function numbersPart(numbers: NumbersModel): TocPart {
  return { id: NUMBERS_HEADING, label: numbers.title, short: TOC_NUMBERS_SHORT, entries: [] };
}

/** The tables stand alone: one place at their heading; their tabs are not entries. */
function tablesPart(tables: TablesModel): TocPart {
  return { id: TABLES_HEADING, label: tables.title, short: TOC_TABLES_SHORT, entries: [] };
}

/** The collectible tiles stand alone, first: one place, at their own heading. */
function collectPart(): TocPart {
  return { id: COLLECT_HEADING, label: COLLECT_TITLE, short: TOC_COLLECT_SHORT, entries: [] };
}

function gamesPart(kinds: KindTab[]): TocPart | null {
  if (kinds.length === 0) return null;
  // One kind has no tab: the part stands alone, at its own heading.
  const entries: TocEntry[] =
    kinds.length === 1
      ? []
      : kinds.map((tab) => {
          const value = tab.groups.reduce((sum, group) => sum + group.count, 0);
          return {
            id: kindPanelId(tab.kind),
            label: tab.label,
            count: { value, text: gamesText(value) },
            landing: GAMES_HEADING,
          };
        });
  return { id: GAMES_HEADING, label: GAMES_TITLE, short: TOC_GAMES_SHORT, entries };
}

/** The list, or null unless the page has two parts and at least `MIN_TOC_PLACES` places. The
 * collectible tiles (`collect`) come first, then the numbers; the tables follow the squad. */
export function seasonToc(
  squad: SquadModel | null,
  kinds: KindTab[],
  leaders: LeadersModel | null = null,
  collect = false,
  tables: TablesModel | null = null,
  numbers: NumbersModel | null = null,
): TocPart[] | null {
  const parts = [
    collect ? collectPart() : null,
    numbers === null ? null : numbersPart(numbers),
    squad === null ? null : squadPart(squad),
    tables === null ? null : tablesPart(tables),
    leaders === null ? null : leadersPart(leaders),
    gamesPart(kinds),
  ].filter((part): part is TocPart => part !== null);
  if (parts.length < 2) return null;
  return placesOf(parts).length >= MIN_TOC_PLACES ? parts : null;
}
