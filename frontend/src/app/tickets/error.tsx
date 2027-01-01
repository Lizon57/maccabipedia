"use client";

import { useSearchParams } from "next/navigation";
import { PortalError } from "@/components/ui/portal/portal-error";
import { FAIL_FILTERED_TEXT, FAIL_TEXT } from "@/lib/labels";
import { isFiltered, parseFilters } from "@/lib/tickets/filters";
import { TICKETS_FAIL_TITLE } from "@/lib/tickets/words";

/** The sentence about the filter is said only when one is chosen. */
export default function TicketsError() {
  const query = useSearchParams();
  const filtered = isFiltered(
    parseFilters(Object.fromEntries([...query.keys()].map((name) => [name, query.getAll(name)]))),
  );
  return (
    <PortalError title={TICKETS_FAIL_TITLE} text={filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT} />
  );
}
