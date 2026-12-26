import { iconLegend } from "@/components/ui/legend";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import { SQUAD_HEADING } from "@/lib/season/section-ids";
import type { SquadModel } from "@/lib/season/squad";
import { PositionRow } from "./position-row";
import styles from "./squad-section.module.css";
import { StaffCard } from "./staff-card";

/** "סגל וצוות מקצועי": the staff card and a row per position; the title opens the legend.
 * Server-rendered, no script. */
export function SquadSection({ model }: { model: SquadModel }) {
  return (
    <PageColumn className={styles.root}>
      <SectionCard
        id={SQUAD_HEADING}
        title={model.title}
        bar
        fold={{ count: model.countText }}
        legend={iconLegend(model.legend)}
      >
        {model.partialNote !== null && <p className={styles.note}>{model.partialNote}</p>}
        {model.topScorerNote !== null && <p className={styles.note}>{model.topScorerNote}</p>}
        {model.starNote !== null && <p className={styles.note}>{model.starNote}</p>}
        {model.staff !== null && <StaffCard model={model.staff} />}
        <div className={styles.rows}>
          {model.rows.map((row) => (
            <PositionRow key={row.key} row={row} topScorerLabel={model.topScorerLabel} />
          ))}
        </div>
      </SectionCard>
    </PageColumn>
  );
}
