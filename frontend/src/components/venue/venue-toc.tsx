"use client";

import { type ReactNode, useMemo } from "react";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { useRecord } from "@/components/ui/record-page/record-scope";
import { tocOn } from "@/lib/page-features";
import { recordToc } from "@/lib/record-page/toc";

/** The page's table of contents round its sections. */
export function VenueToc({ children }: { children: ReactNode }) {
  const { view, ids } = useRecord();
  const parts = useMemo(() => recordToc(view, ids), [view, ids]);
  return (
    <PageToc parts={parts} on={tocOn("venue", parts.length)}>
      {children}
    </PageToc>
  );
}
