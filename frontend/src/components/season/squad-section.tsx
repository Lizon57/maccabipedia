import { Legend } from "@/components/ui/legend";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import { SQUAD_HEADING } from "@/lib/season/section-ids";
import type { SquadModel } from "@/lib/season/squad";
import { PositionRow } from "./position-row";
import styles from "./squad-section.module.css";
import { StaffCard } from "./staff-card";

/** "סגל וצוות מקצועי": the staff card, a row per position, and the legend. Server-rendered,
 * no script. */
export function SquadSection({ model }: { model: SquadModel }) {
  return (
    <PageColumn className={styles.root}>
      <SectionCard id={SQUAD_HEADING} title={model.title} bar fold={{ count: model.countText }}>
        {model.partialNote !== null && <p className={styles.note}>{model.partialNote}</p>}
        {model.staff !== null && <StaffCard model={model.staff} />}
        <div className={styles.rows}>
          {model.rows.map((row) => (
            <PositionRow key={row.key} row={row} topScorerLabel={model.topScorerLabel} />
          ))}
        </div>
        <Legend items={model.legend} />
      </SectionCard>
    </PageColumn>
  );
}
