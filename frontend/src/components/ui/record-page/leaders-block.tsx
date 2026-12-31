"use client";

import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { SectionCard } from "@/components/ui/section-card";
import { useRecord } from "./record-scope";

/** "שיאנים": who played and scored most in the page's games. It follows the view (a club's
 * chosen name), not the balance table's rows, and starts again at "רשמיים" for each: the `key`
 * remounts the block, and its ids are the view's own. No list: no section. */
export function LeadersBlock() {
  const { view, ids } = useRecord();
  if (view.leaders === null) return null;
  return (
    <SectionCard key={view.key} id={ids.leaders} title={view.leaders.title}>
      <LeaderTabs model={view.leaders} />
    </SectionCard>
  );
}
