// The season page's table of contents as data (T38). Built from the finished squad and games
// models, so its names and counts are the page's own and cannot drift. Pure.
import {
  ARTICLES_TITLE,
  COLLECT_TITLE,
  GAMES_TITLE,
  gamesText,
  TOC_ARTICLES_SHORT,
  TOC_COLLECT_SHORT,
  TOC_GAMES_SHORT,
  TOC_LEADERS_SHORT,
  TOC_NUMBERS_SHORT,
  TOC_SQUAD_SHORT,
  TOC_STAFF_LABEL,
  TOC_TABLES_SHORT,
} from "../labels";
import type { LeadersModel } from "../leaders";
import { FROM_LIBRARY_TITLE, LIBRARY_LABEL } from "../library/words";
import { onePlace, type TocEntry, type TocPart } from "../page-toc";
import type { KindTab } from "./games";
import type { NumbersModel } from "./numbers";
import {
  ARTICLES_HEADING,
  COLLECT_HEADING,
  GAMES_HEADING,
  kindPanelId,
  LEADERS_HEADING,
  LIBRARY_HEADING,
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
  return onePlace(LEADERS_HEADING, leaders.title, TOC_LEADERS_SHORT);
}

/** The numbers stand alone: one place at their heading; their tabs are not entries. */
function numbersPart(numbers: NumbersModel): TocPart {
  return onePlace(NUMBERS_HEADING, numbers.title, TOC_NUMBERS_SHORT);
}

/** The tables stand alone: one place at their heading; their tabs are not entries. */
function tablesPart(tables: TablesModel): TocPart {
  return onePlace(TABLES_HEADING, tables.title, TOC_TABLES_SHORT);
}

/** The collectible tiles stand alone, first: one place, at their own heading. */
function collectPart(): TocPart {
  return onePlace(COLLECT_HEADING, COLLECT_TITLE, TOC_COLLECT_SHORT);
}

/** With no game at all (`noGames`) the section is there to say so. */
function gamesPart(kinds: KindTab[], noGames: boolean): TocPart | null {
  if (kinds.length === 0) {
    return noGames ? onePlace(GAMES_HEADING, GAMES_TITLE, TOC_GAMES_SHORT) : null;
  }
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

/** The list; null for a season with no section at all, or fewer than `page-features.json` asks for. The
 * collectible tiles (`collect`) come first, then the library's items and the numbers; the tables follow the squad, and the
 * outside articles (`articles`) are last. */
export function seasonToc(
  squad: SquadModel | null,
  kinds: KindTab[],
  leaders: LeadersModel | null = null,
  collect = false,
  tables: TablesModel | null = null,
  numbers: NumbersModel | null = null,
  noGames = false,
  articles = false,
  library = false,
): TocPart[] {
  return [
    collect ? collectPart() : null,
    library ? onePlace(LIBRARY_HEADING, FROM_LIBRARY_TITLE, LIBRARY_LABEL) : null,
    numbers === null ? null : numbersPart(numbers),
    squad === null ? null : squadPart(squad),
    tables === null ? null : tablesPart(tables),
    leaders === null ? null : leadersPart(leaders),
    gamesPart(kinds, noGames),
    articles ? onePlace(ARTICLES_HEADING, ARTICLES_TITLE, TOC_ARTICLES_SHORT) : null,
  ].filter((part): part is TocPart => part !== null);
}
