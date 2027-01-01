// A branch's court as a poster's ground (T54).
import { SPORT_ART } from "@/components/ui/hero-sport-art";
import type { Sport } from "@/lib/api/types";
import styles from "./court-ground.module.css";

/** The branch's court (the hero's own drawing), once a page: every poster is a `<use>` of it. */
export function CourtDefs({ sport }: { sport: Sport }) {
  return (
    <svg className={styles.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <symbol id={`court-${sport}`}>{SPORT_ART[sport]?.landscape}</symbol>
    </svg>
  );
}

export function Court({ sport }: { sport: Sport }) {
  return (
    <svg className={styles.court} aria-hidden="true" focusable="false">
      <use href={`#court-${sport}`} width="100%" height="100%" />
    </svg>
  );
}
