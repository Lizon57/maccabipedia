"use client";

import { type ReactNode, useMemo } from "react";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { opponentToc } from "@/lib/opponent/toc";
import { tocOn } from "@/lib/page-features";
import { useOpponent } from "./opponent-scope";

/** The page's table of contents round its sections: the ones the chosen name has. */
export function OpponentToc({ children }: { children: ReactNode }) {
  const { view } = useOpponent();
  const parts = useMemo(() => opponentToc(view), [view]);
  return (
    <PageToc parts={parts} on={tocOn("opponent", parts.length)}>
      {children}
    </PageToc>
  );
}
