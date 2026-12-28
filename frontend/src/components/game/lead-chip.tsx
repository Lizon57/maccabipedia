import { cx } from "@/lib/cx";
import type { LeadChipModel } from "@/lib/game/periods";
import styles from "./lead-chip.module.css";

/** (A golden set has no chip, only its winner in words.)
 * The running score after a period as a chip (yellow when Maccabi leads, navy when it trails,
 * grey when level) and its words: "יתרון 9", "מכבי מובילה". The chip is `dir="ltr"` so `17:27`
 * reads the same in the RTL page. Its two parts are children of the caller's flex row. */
export function LeadChip({ lead }: { lead: LeadChipModel }) {
  return (
    <span className={styles.lead}>
      {lead.scoreText === null ? null : (
        <span className={cx(styles.chip, styles[lead.tone])} dir="ltr">
          {lead.scoreText}
        </span>
      )}
      <span className={styles.words}>
        {lead.textPrefix ? <span className={styles.prefix}>{lead.textPrefix}</span> : null}
        {lead.text}
      </span>
    </span>
  );
}
