"use client";

import { type ReactNode, useRef } from "react";
import { TOC_LABEL } from "@/lib/labels";
import type { TocOn } from "@/lib/page-features";
import type { TocPart } from "@/lib/page-toc";
import styles from "./page-toc.module.css";
import { TocBar } from "./toc-bar";
import { TocLines } from "./toc-lines";
import { usePageToc } from "./use-page-toc";

/** A table of contents around the page's sections (T38): lines in the free margin of a wide
 * window with a mouse, a bar at the top everywhere else (CSS picks one). One navigation holds
 * both. Rendered on the server too, so every link is in the HTML; the reader's place is marked
 * only once the page is running. Knows nothing about what the sections are. Where no device shows it there
 * is no list, and the content keeps its place in the tree (the songs portal's box, as results come). */
export function PageToc({
  parts,
  on,
  below,
  children,
}: {
  parts: TocPart[];
  /** The devices that show the list (`tocOn`). */
  on: TocOn;
  /** What stands under the lines in the margin (the page's notes, T103); not in the bar. */
  below?: ReactNode;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const { current, stuck, onJump, onTop } = usePageToc(parts, wrap, nav);
  return (
    <div ref={wrap} className={styles.wrap}>
      {(on.phone || on.computer) && (
        <nav
          ref={nav}
          className={styles.nav}
          aria-label={TOC_LABEL}
          data-stuck={stuck || undefined}
          data-only={on.phone && on.computer ? undefined : on.phone ? "phone" : "computer"}
        >
          <TocLines parts={parts} current={current} onJump={onJump} below={below} />
          <TocBar parts={parts} current={current} onJump={onJump} onTop={onTop} />
        </nav>
      )}
      {children}
    </div>
  );
}
