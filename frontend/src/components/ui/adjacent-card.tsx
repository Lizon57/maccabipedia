import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import styles from "./adjacent-card.module.css";

/** What one previous / next link shows, in both forms. */
export type AdjacentItem = {
  href: string;
  /** Line 1, beside the arrow (a date); null: the title is the only line, and the arrow is in it. */
  meta: ReactNode | null;
  /** Hero form, the bold line. */
  heroTitle: ReactNode;
  /** Row form, the bold line. */
  rowTitle: ReactNode;
};

type Props = {
  /** "hero": a small outlined link on the navy band. "row": a card on the page background. */
  variant: "hero" | "row";
  direction: "previous" | "next";
  /** The direction word: "הקודם" / "הבא", "העונה הקודמת" / "העונה הבאה". */
  word: string;
  item: AdjacentItem;
};

/** A link to the previous or the next page of a sequence: an arrow at the card's outer edge, on its
 * first line, and what it leads to. The direction word is only heard (the owner, 2026-12-31). */
export function AdjacentCard({ variant, direction, word, item }: Props) {
  const arrow = <span aria-hidden="true">{direction === "previous" ? "→ " : " ←"}</span>;
  const withArrow = (line: ReactNode) => (
    <>
      {direction === "previous" ? arrow : null}
      <span className="sr-only">{word} </span>
      {line}
      {direction === "next" ? arrow : null}
    </>
  );
  const title = variant === "hero" ? item.heroTitle : item.rowTitle;
  const classes = cx(styles.card, styles[variant], direction === "next" ? styles.next : "");
  return (
    <SiteLink href={item.href} className={classes}>
      {item.meta === null ? null : <span className={styles.meta}>{withArrow(item.meta)}</span>}
      <span className={styles.name}>{item.meta === null ? withArrow(title) : title}</span>
    </SiteLink>
  );
}
