"use client";

import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { SectionCard } from "@/components/ui/section-card";
import { LEADERS_HEADING } from "@/lib/opponent/section-ids";
import { useOpponent } from "./opponent-scope";

/** "שיאנים": who played and scored most against this club, under the collectible tiles. It follows
 * the chosen name (not the balance table's rows) and starts again at "כל הרשמיים" for each name:
 * the `key` remounts the block, and its ids are the view's own. No list: no section. */
export function LeadersBlock() {
  const { view } = useOpponent();
  if (view.leaders === null) return null;
  return (
    <SectionCard key={view.key} id={LEADERS_HEADING} title={view.leaders.title}>
      <LeaderTabs model={view.leaders} />
    </SectionCard>
  );
}
