import { SectionCard } from "@/components/ui/section-card";
import type { LeadersModel } from "@/lib/leaders";
import { packLeaders } from "@/lib/season/leaders-data";
import { LEADERS_HEADING } from "@/lib/season/section-ids";
import { LeadersPanels } from "./leaders-panels";

/** "שיאנים": who led the season, under a folding title bar, after the squad and before the games.
 * The block itself is shared (`components/ui/leaders/`). */
export function LeadersSection({ model }: { model: LeadersModel }) {
  return (
    <SectionCard id={LEADERS_HEADING} title={model.title} fold={{ count: null }}>
      <LeadersPanels leaders={packLeaders(model)} />
    </SectionCard>
  );
}
