"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { FailCard } from "@/components/ui/fail-card";
import { PageColumn } from "@/components/ui/page-column";
import { isFiltered, parseFilters } from "@/lib/songs/filters";

/** The songs portal when one of its answers failed (T61): the list's card in place of the whole portal,
 * because the box's lists and counts come from the answer that failed. Only the portal: a song
 * page has the site's error page. The sentence about the filter is said only when one is chosen. */
export default function PortalError() {
  const query = useSearchParams();
  const filtered = isFiltered(
    parseFilters(Object.fromEntries([...query.keys()].map((name) => [name, query.getAll(name)]))),
  );
  useEffect(() => {
    document.title = "השירים לא נטענו | מכביפדיה";
  }, []);
  return (
    <PageColumn clearDisc>
      <FailCard
        title="השירים לא נטענו"
        text={filtered ? "הסינון שבחרתם נשמר. אפשר לנסות שוב." : "אפשר לנסות שוב."}
      />
    </PageColumn>
  );
}
