import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { SectionCard } from "@/components/ui/section-card";
import type { LeadersModel } from "@/lib/leaders";
import { LEADERS_HEADING } from "@/lib/season/section-ids";

/** "שיאנים": who led the season, under a folding title bar, after the squad and before the games.
 * The block itself is shared (`components/ui/leaders/`). */
export function LeadersSection({ model }: { model: LeadersModel }) {
  return (
    <SectionCard id={LEADERS_HEADING} title={model.title} fold={{ count: null }}>
      <LeaderTabs model={model} />
    </SectionCard>
  );
}
