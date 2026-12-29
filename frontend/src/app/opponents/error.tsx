"use client";

import { useEffect } from "react";
import { PageColumn } from "@/components/ui/page-column";
import { FailCard } from "@/components/ui/waiting/fail-card";
import { FAIL_TEXT, OPPONENTS_FAIL_TITLE } from "@/lib/labels";

/** The opponents portal when its answer failed. The address keeps the filters, so trying again brings
 * them back. */
export default function PortalError() {
  useEffect(() => {
    document.title = `${OPPONENTS_FAIL_TITLE} | מכביפדיה`;
  }, []);
  return (
    <PageColumn clearDisc>
      <FailCard title={OPPONENTS_FAIL_TITLE} text={FAIL_TEXT} />
    </PageColumn>
  );
}
