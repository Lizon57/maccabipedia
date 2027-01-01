"use client";

import { useSearchParams } from "next/navigation";
import { PortalError } from "@/components/ui/portal/portal-error";
import { FAIL_FILTERED_TEXT, FAIL_TEXT } from "@/lib/labels";
import { isFiltered, parseFilters } from "@/lib/tickets/filters";
import { PORTALS, type PortalKey } from "@/lib/tickets/portals";

/** A portal whose list did not come; the sentence about the filter is said only when one is
 * chosen. */
export function PortalFailed({ portal }: { portal: PortalKey }) {
  const query = useSearchParams();
  const { failTitle, kinds } = PORTALS[portal];
  const params = Object.fromEntries([...query.keys()].map((name) => [name, query.getAll(name)]));
  const filtered = isFiltered(parseFilters(params, kinds));
  return <PortalError title={failTitle} text={filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT} />;
}
