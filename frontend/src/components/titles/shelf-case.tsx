"use client";

import type { ReactNode } from "react";
import { FoldSign } from "@/components/ui/fold-sign";
import { useSlide } from "@/components/ui/hooks/use-slide";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import styles from "./shelf-case.module.css";

/** One competition of the cabinet: its line and its shelf (`children`). Under 48rem the line is the
 * button that opens the shelf, closed at first (T108); from 48rem, without scripts and on paper, the
 * shelf is always there and nothing folds, by CSS alone, so nothing jumps as the scripts start. What was
 * opened comes back on Back and forward. */
export function ShelfCase({
  id,
  name,
  count,
  last,
  cup,
  children,
}: {
  id: string;
  name: string;
  count: string;
  last: string;
  cup: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useVisitState(`shelf|${id}`, false);
  const [shelf, onPress] = useSlide(open, { display: "block" });
  return (
    <section className={styles.case} aria-labelledby={id} data-closed={open ? undefined : ""}>
      <div className={styles.head}>
        <span className={styles.cup}>{cup}</span>
        <h3 id={id} className={styles.title}>
          <span>
            {name}
            <small className={styles.last} aria-hidden="true">
              {last}
            </small>
          </span>{" "}
          <b>{count}</b>
        </h3>
        <button
          type="button"
          className={styles.fold}
          aria-expanded={open}
          aria-labelledby={id}
          data-fold=""
          onClick={(event) => {
            onPress(event);
            setOpen(!open);
          }}
        >
          <FoldSign open={open} />
        </button>
      </div>
      <div ref={shelf} className={styles.shelf}>
        {children}
      </div>
    </section>
  );
}
