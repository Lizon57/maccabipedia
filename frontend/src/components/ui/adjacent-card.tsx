import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import styles from "./adjacent-card.module.css";

/** What one previous / next link shows, in both forms. */
export type AdjacentItem = {
  href: string;
  /** Line 1, beside the arrow (a date), in place of the direction word, which is then only heard;
   * null shows the word. */
  meta: ReactNode | null;
  /** Hero form, line 2 (bold). */
  heroTitle: ReactNode;
  /** Row form, line 2 (bold). */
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

/** A link to the previous or the next page of a sequence: the direction, then what it leads
 * to. Arrows are decoration. */
export function AdjacentCard({ variant, direction, word, item }: Props) {
  const arrow = <span aria-hidden="true">{direction === "previous" ? "→ " : " ←"}</span>;
  const text =
    item.meta === null ? (
      word
    ) : (
      <>
        <span className="sr-only">{word} </span>
        {item.meta}
      </>
    );
  const classes = cx(styles.card, styles[variant], direction === "next" ? styles.next : "");
  return (
    <SiteLink href={item.href} className={classes}>
      <span className={styles.meta}>
        {direction === "previous" ? arrow : null}
        {text}
        {direction === "next" ? arrow : null}
      </span>
      <span className={styles.name}>{variant === "hero" ? item.heroTitle : item.rowTitle}</span>
    </SiteLink>
  );
}
