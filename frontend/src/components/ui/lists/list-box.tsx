"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { ScrollRegion } from "@/components/ui/table/scroll-region";
import styles from "./list-box.module.css";

/** A list's rows and what stands under them. Open (`height` from `useShowAll`), the two keep the
 * height they had closed: the box, first, takes what the rest leaves. */
export function ListHold({
  ref,
  height,
  children,
}: {
  ref: Ref<HTMLDivElement>;
  height: number | null;
  children: ReactNode;
}) {
  return (
    <div
      ref={ref}
      className={styles.hold}
      data-held={height === null ? undefined : ""}
      style={height === null ? undefined : ({ "--list-height": `${height}px` } as CSSProperties)}
    >
      {children}
    </div>
  );
}

/** The box an open list scrolls in, inside a `ListHold`: named, focusable, its place kept for the
 * visit, with a fade and an arrow while there is more below. `onNearEnd`: draw more rows. */
export function ListBox({
  scrollKey,
  label,
  onNearEnd,
  children,
}: {
  scrollKey: string;
  label: string;
  onNearEnd: () => void;
  children: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <ScrollRegion
        scrollKey={scrollKey}
        className={styles.box}
        label={label}
        onNearEnd={onNearEnd}
      >
        {children}
        <span className={styles.more} aria-hidden="true">
          <ChevronIcon size={20} />
        </span>
      </ScrollRegion>
    </div>
  );
}
