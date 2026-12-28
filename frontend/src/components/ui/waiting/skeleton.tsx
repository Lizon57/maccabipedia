import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./skeleton.module.css";

/** A grey card: a picture and two lines. Decorative. */
function SkeletonCard() {
  return (
    <li aria-hidden="true">
      <span className={cx(styles.shape, styles["card-picture"])} />
      <span className={cx(styles.shape, styles.line)} />
      <span className={cx(styles.shape, styles.line)} />
    </li>
  );
}

/** The grid of grey cards of a list that is being filtered: as many as a first page of results. */
export function SkeletonCards({ count = 10, className }: { count?: number; className?: string }) {
  return (
    <ul className={cx(styles.cards, className)} aria-hidden="true">
      {Array.from({ length: count }, (_, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: ten identical shapes that never change
        <SkeletonCard key={at} />
      ))}
    </ul>
  );
}

/** The grey rows of a table that is being filtered (the players list, T44). */
export function SkeletonRows({ count = 10 }: { count?: number }) {
  return (
    <ul className={styles.rows} aria-hidden="true">
      {Array.from({ length: count }, (_, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: ten identical shapes that never change
        <li key={at} className={cx(styles.shape, styles.row)} />
      ))}
    </ul>
  );
}

/** The shape of any page that is coming: a hero band holding `children` (the logo and the words),
 * a white box over its lower edge and a grid of cards. One for every page: a shape per page would
 * go stale with each change to a page. */
export function PageSkeleton({ children }: { children: ReactNode }) {
  return (
    <>
      <div className={cx(styles.shape, styles.hero)}>
        <div className={styles["hero-body"]}>{children}</div>
      </div>
      <div className={cx(styles.shape, styles.box)} aria-hidden="true" />
      <SkeletonCards className={styles["page-cards"]} />
    </>
  );
}
