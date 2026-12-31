import type { CupName } from "@/lib/api/types";
import { Cup } from "./cup";
import type { LegendGroup } from "./legend";
import styles from "./legend.module.css";

/** What each drawn cup stands for, as a group of a section's legend (a page that draws cups sets
 * `--legend-sign: 44px` round it). */
export function cupLegend(cups: readonly { cup: CupName; name: string }[]): LegendGroup {
  return {
    key: "cups",
    name: "תארים",
    entries: cups.map(({ cup, name }) => ({
      key: cup,
      sign: (
        <span className={styles["cup-sign"]}>
          <Cup kind={cup} />
        </span>
      ),
      label: name,
    })),
  };
}
