import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import styles from "./adjacent-card.module.css";

/** What one previous / next link shows, in both forms. The direction word is not here: the
 * nav adds it. */
export type AdjacentItem = {
  href: string;
  /** Hero form, line 1, next to the direction word (a date); null for the word alone. */
  heroMeta: ReactNode | null;
  /** Hero form, line 2 (bold). */
  heroTitle: ReactNode;
  /** Row form, line 2 (bold). */
  rowTitle: ReactNode;
  /** Row form, line 2, muted after the title (a date); null for none. */
  rowMeta: ReactNode | null;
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
  const directionText =
    direction === "previous" ? (
      <>
        {arrow}
        {word}
      </>
    ) : (
      <>
        {word}
        {arrow}
      </>
    );
  const classes = cx(styles.card, styles[variant], direction === "next" ? styles.next : "");
  const body =
    variant === "hero" ? (
      <>
        <span className={styles.meta}>
          {item.heroMeta === null ? (
            directionText
          ) : direction === "previous" ? (
            <>
              {directionText} · {item.heroMeta}
            </>
          ) : (
            <>
              {item.heroMeta} · {directionText}
            </>
          )}
        </span>
        <span className={styles.name}>{item.heroTitle}</span>
      </>
    ) : (
      <>
        <span className={styles.meta}>{directionText}</span>
        <span className={styles.line}>
          <span className={styles.name}>{item.rowTitle}</span>
          {item.rowMeta !== null && (
            <>
              {" "}
              {/* The dot before it is the CSS's: none when the date wraps to its own line. */}
              <span className={styles.date}>{item.rowMeta}</span>
            </>
          )}
        </span>
      </>
    );
  return (
    <SiteLink href={item.href} className={classes}>
      {body}
    </SiteLink>
  );
}
