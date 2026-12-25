import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import type { LeadersModel } from "@/lib/leaders";
import { LEADERS_HEADING } from "@/lib/season/section-ids";
import styles from "./leaders-section.module.css";

/** "שיאנים": who led the season, under a folding title bar, after the squad and before the games.
 * The block itself is shared (`components/ui/leaders/`). */
export function LeadersSection({ model }: { model: LeadersModel }) {
  return (
    <PageColumn className={styles.root}>
      <SectionCard id={LEADERS_HEADING} title={model.title} bar fold={{ count: null }}>
        <LeaderTabs model={model} />
      </SectionCard>
    </PageColumn>
  );
}
