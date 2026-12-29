import type { LegendGroup } from "@/components/ui/legend";
import { ResultSwatch } from "@/components/ui/result-bar";
import { NO_RESULT, NUMBERS_DRAWS, NUMBERS_LOSSES, NUMBERS_WINS } from "@/lib/labels";

/** What the colours of the cards' bars mean (seasons, opponents): a draw and an unknown result only
 * when one is on screen. */
export function resultLegend({
  draws,
  unknown,
}: {
  draws: boolean;
  unknown: boolean;
}): LegendGroup {
  return {
    key: "results",
    name: "משחקים",
    entries: [
      { key: "win", sign: <ResultSwatch kind="win" />, label: NUMBERS_WINS },
      ...(draws ? [{ key: "draw", sign: <ResultSwatch kind="draw" />, label: NUMBERS_DRAWS }] : []),
      { key: "loss", sign: <ResultSwatch kind="loss" />, label: NUMBERS_LOSSES },
      ...(unknown
        ? [{ key: "unknown", sign: <ResultSwatch kind="unknown" />, label: NO_RESULT }]
        : []),
    ],
  };
}
