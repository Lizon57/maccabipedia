"use client";

import { useEffect, useRef } from "react";
import { NameLink } from "@/components/ui/name-link";
import { useVisitState } from "@/components/ui/use-visit-state";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { LEADERS_LESS, leadersMoreText } from "@/lib/labels";
import { type LeaderCardModel, MORE_ROWS, rowsOf } from "@/lib/leaders";
import styles from "./leader-card.module.css";

/** One list of the leaders: a navy head, the ranked rows, and a foot that opens up to 10 more rows
 * ("עוד") or goes back to the first ones ("פחות"). The rows opened are kept for the visit (Back).
 * Only the rows that show are rendered; without scripts the first rows show and the buttons are
 * hidden. When the button the reader pressed goes away, the focus moves to the one that stays. */
export function LeaderCard({ card }: { card: LeaderCardModel }) {
  const [shown, setShown] = useVisitState<number>(`leaders-rows|${card.id}`, card.firstRows);
  const more = useRef<HTMLButtonElement>(null);
  const less = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<"more" | "less" | null>(null);
  const rows = rowsOf(card);
  const total = rows.length;
  const left = total - shown;
  const open = shown > card.firstRows;
  // A capped list says so when every row it has is open ("עוד" is gone then, "פחות" stays).
  const capNote = left === 0 ? card.capped : null;

  // After the render that removed the pressed button.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per change of the rows shown
  useEffect(() => {
    const target = focusAfter.current === "more" ? more.current : less.current;
    if (focusAfter.current !== null) target?.focus();
    focusAfter.current = null;
  }, [shown]);

  function showMore() {
    const next = Math.min(total, shown + MORE_ROWS);
    if (next >= total) focusAfter.current = "less";
    setShown(next);
  }

  function showFewer() {
    focusAfter.current = "more";
    setShown(card.firstRows);
  }

  const headingId = `${card.id}-title`;
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h3 id={headingId} className={styles.title}>
          {card.title}
        </h3>
        <span className={styles.count}>{card.countText}</span>
      </div>
      <ol className={styles.rows} aria-labelledby={headingId}>
        {rows.slice(0, shown).map((row) => (
          <li key={row.key} className={cx(styles.row, row.first && styles.first)}>
            <span className={styles.place}>{row.place}</span>
            <span className={styles.name}>
              <NameLink href={row.href}>{row.name}</NameLink>
            </span>
            <span className={styles.value}>{formatNumber(row.value)}</span>
          </li>
        ))}
      </ol>
      {(left > 0 || open || card.partial !== null || capNote !== null) && (
        <div className={styles.foot}>
          {(card.partial !== null || capNote !== null) && (
            <span className={styles.notes}>
              {card.partial !== null && <span>{card.partial}</span>}
              {capNote !== null && <span>{capNote}</span>}
            </span>
          )}
          <span className={styles.actions}>
            {left > 0 && (
              <button
                ref={more}
                type="button"
                className={styles.button}
                aria-label={`${leadersMoreText(Math.min(MORE_ROWS, left))}, ${card.title}`}
                onClick={showMore}
              >
                {leadersMoreText(Math.min(MORE_ROWS, left))}
              </button>
            )}
            {open && (
              <button
                ref={less}
                type="button"
                className={styles.button}
                aria-label={`${LEADERS_LESS}, ${card.title}`}
                onClick={showFewer}
              >
                {LEADERS_LESS}
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
