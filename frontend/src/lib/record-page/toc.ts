// The contents list of a page of one thing's games, as data: its sections, each one place. A view
// may have no leaders or no games to remember.
import { ALL_GAMES_TITLE, BALANCE_TITLE, MEMORY_TITLE } from "../labels";
import { onePlace, type TocPart } from "../page-toc";
import type { RecordIds, RecordViewModel } from "./model";

export function recordToc(
  view: Pick<RecordViewModel, "leaders" | "memory">,
  ids: RecordIds,
): TocPart[] {
  return [
    ...(view.leaders === null ? [] : [onePlace(ids.leaders, view.leaders.title)]),
    onePlace(ids.balance, BALANCE_TITLE),
    ...(view.memory === null || view.memory.length === 0
      ? []
      : [onePlace(ids.memory, MEMORY_TITLE)]),
    onePlace(ids.games, ALL_GAMES_TITLE),
  ];
}
