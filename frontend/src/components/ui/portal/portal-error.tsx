"use client";

import { useEffect } from "react";
import { PageColumn } from "@/components/ui/page-column";
import { FailCard } from "@/components/ui/waiting/fail-card";
import { FAIL_TEXT } from "@/lib/labels";

/** A portal when its answer failed (T44, T61): the list's card in place of the whole page. The address
 * keeps what was chosen, so trying again brings it back. Only the portal's `error.tsx` draws it: the
 * pages below have the site's. */
export function PortalError({ title, text = FAIL_TEXT }: { title: string; text?: string }) {
  useEffect(() => {
    document.title = `${title} | מכביפדיה`;
  }, [title]);
  return (
    <PageColumn clearDisc>
      <FailCard title={title} text={text} />
    </PageColumn>
  );
}
