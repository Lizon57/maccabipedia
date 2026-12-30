// The opponent page's table of contents as data: its sections, each one place. It follows the chosen
// name, which may have no leaders or no games to remember.
import { ALL_GAMES_TITLE, BALANCE_TITLE, COLLECT_TITLE, MEMORY_TITLE } from "../labels";
import { tocParts } from "../page-features";
import { onePlace, type TocPart } from "../page-toc";
import type { ViewModel } from "./model";
import {
  BALANCE_HEADING,
  COLLECT_HEADING,
  GAMES_HEADING,
  LEADERS_HEADING,
  MEMORY_HEADING,
} from "./section-ids";

export function opponentToc(view: Pick<ViewModel, "leaders" | "memory">): TocPart[] {
  return tocParts("opponent", [
    onePlace(COLLECT_HEADING, COLLECT_TITLE),
    ...(view.leaders === null ? [] : [onePlace(LEADERS_HEADING, view.leaders.title)]),
    onePlace(BALANCE_HEADING, BALANCE_TITLE),
    ...(view.memory === null || view.memory.length === 0
      ? []
      : [onePlace(MEMORY_HEADING, MEMORY_TITLE)]),
    onePlace(GAMES_HEADING, ALL_GAMES_TITLE),
  ]);
}
