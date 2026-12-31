"use client";

import { type ReactNode, useMemo } from "react";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { useRecord } from "@/components/ui/record-page/record-scope";
import { SEASONS_TITLE } from "@/lib/competition/words";
import { tocOn } from "@/lib/page-features";
import { onePlace } from "@/lib/page-toc";
import { recordToc } from "@/lib/record-page/toc";

/** The page's table of contents round its sections: the seasons, then the shared ones. */
export function CompetitionToc({
  seasonsId,
  children,
}: {
  seasonsId: string;
  children: ReactNode;
}) {
  const { view, ids } = useRecord();
  const parts = useMemo(
    () => [onePlace(seasonsId, SEASONS_TITLE), ...recordToc(view, ids)],
    [seasonsId, view, ids],
  );
  return (
    <PageToc parts={parts} on={tocOn("competition", parts.length)}>
      {children}
    </PageToc>
  );
}
