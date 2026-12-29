"use client";

import { useEffect } from "react";
import { PageColumn } from "@/components/ui/page-column";
import { FailCard } from "@/components/ui/waiting/fail-card";
import { FAIL_TEXT } from "@/lib/labels";

/** A portal when its answer failed. The address keeps the filters, so trying again brings them
 * back. */
export function PortalError({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} | מכביפדיה`;
  }, [title]);
  return (
    <PageColumn clearDisc>
      <FailCard title={title} text={FAIL_TEXT} />
    </PageColumn>
  );
}
