"use client";

import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { type PackedLeaders, unpackLeaders } from "@/lib/season/leaders-data";

/** The season's leaders as a client block (T150): the browser gets their small data, not the drawn
 * tabs and lists a second time; the server still draws every tab into the HTML. The boundary is here
 * and not in the shared block: the players portal would only get more script. */
export function LeadersPanels({ leaders }: { leaders: PackedLeaders }) {
  return <LeaderTabs model={unpackLeaders(leaders)} />;
}
