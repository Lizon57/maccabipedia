"use client";

import { useEffect } from "react";
import { FailCard } from "@/components/ui/fail-card";
import { PageColumn } from "@/components/ui/page-column";
import { PLAYERS_FAIL_TEXT, PLAYERS_FAIL_TITLE } from "@/lib/labels";

/** The players portal when its answer failed (T44): the portal only, a player page has the site's
 * error page. The address keeps the tab and the filters, so trying again brings them back. */
export default function PortalError() {
  useEffect(() => {
    document.title = `${PLAYERS_FAIL_TITLE} | מכביפדיה`;
  }, []);
  return (
    <PageColumn clearDisc>
      <FailCard title={PLAYERS_FAIL_TITLE} text={PLAYERS_FAIL_TEXT} />
    </PageColumn>
  );
}
