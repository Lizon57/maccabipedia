// The opponent page's table of contents as data: the collectibles, then the sections of the chosen
// name's games.
import { COLLECT_TITLE } from "../labels";
import { onePlace, type TocPart } from "../page-toc";
import { recordToc } from "../record-page/toc";
import type { ViewModel } from "./model";
import { COLLECT_HEADING, OPPONENT_IDS } from "./section-ids";

export function opponentToc(view: Pick<ViewModel, "leaders" | "memory">): TocPart[] {
  return [onePlace(COLLECT_HEADING, COLLECT_TITLE), ...recordToc(view, OPPONENT_IDS)];
}
