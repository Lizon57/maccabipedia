"use client";

import { useSearchParams } from "next/navigation";
import { PortalError } from "@/components/ui/portal/portal-error";
import { FAIL_FILTERED_TEXT, FAIL_TEXT, SONGS_FAIL_TITLE } from "@/lib/labels";
import { isFiltered, parseFilters } from "@/lib/songs/filters";

/** The sentence about the filter is said only when one is chosen. */
export default function SongsError() {
  const query = useSearchParams();
  const filtered = isFiltered(
    parseFilters(Object.fromEntries([...query.keys()].map((name) => [name, query.getAll(name)]))),
  );
  return <PortalError title={SONGS_FAIL_TITLE} text={filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT} />;
}
