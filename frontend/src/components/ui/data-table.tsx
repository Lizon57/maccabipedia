import type { ComponentPropsWithoutRef, ReactNode } from "react";
import styles from "./data-table.module.css";
import { ScrollRegion } from "./scroll-region";

/** The one width a table keeps before it scrolls sideways (the 13-column basketball table): the
 * scroll hint shows until the table's box is this wide (a container query in the CSS). */
export const WIDE_TABLE = "820px";

type TableProps = {
  /** The table's name, read by screen readers (a hidden `<caption>`). */
  caption: string;
  /** A hint line above the table ("גללו את הטבלה הצידה לכל הנתונים"), shown below 48rem. Giving
   * `hint` or `minWidth` makes the table a focusable, named scroll region (the keyboard can
   * scroll it); without both it is a plain table that never scrolls. */
  hint?: string;
  /** The width the table keeps before it scrolls sideways (a CSS length, e.g. "820px"). */
  minWidth?: typeof WIDE_TABLE;
  /** The tall form (T29): the table keeps a maximum height (560px, 440px on phones) and scrolls
   * inside both ways; the head row, the first column and the `<tfoot>` stay in view. A scroll
   * region, so it takes focus like one with a `hint`. */
  tall?: boolean;
  /** Keeps the scroll place on Back and forward under this key (the table must be `tall` or
   * have a `hint`, so it is a scroll region). */
  scrollKey?: string;
  children: ReactNode;
};

/** The shared boxscore table: a scroll region around a `<table>` (navy head, hairline rows). Put
 * `<thead>`, `<tbody>` (and `<tfoot>`) inside; use `Tr`, `Th` and `Td` for tints, a sticky first
 * column and numeric cells. */
export function DataTable({ caption, hint, minWidth, tall, scrollKey, children }: TableProps) {
  const scrolls = Boolean(hint || minWidth || tall);
  const scrollClass = tall ? `${styles.scroll} ${styles.tall}` : styles.scroll;
  const table = (
    <table className={styles.table} style={minWidth ? { minInlineSize: minWidth } : undefined}>
      <caption className="sr-only">{caption}</caption>
      {children}
    </table>
  );
  return (
    <div className={styles.wrap}>
      {hint ? (
        <p className={minWidth || tall ? `${styles.hint} ${styles["hint-wide"]}` : styles.hint}>
          <svg
            className={styles["hint-arrow"]}
            width="18"
            height="12"
            viewBox="0 0 18 12"
            aria-hidden="true"
          >
            <path d="M16 6H2M6 2L2 6l4 4" />
          </svg>
          {hint}
        </p>
      ) : null}
      {scrolls ? (
        scrollKey !== undefined ? (
          <ScrollRegion scrollKey={scrollKey} className={scrollClass} label={caption}>
            {table}
          </ScrollRegion>
        ) : (
          <section
            className={scrollClass}
            aria-label={caption}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region must take focus so the keyboard can scroll it
            tabIndex={0}
          >
            {table}
          </section>
        )
      ) : (
        <div className={styles.clip}>{table}</div>
      )}
    </div>
  );
}

/** A row; `tint` shades it (the bench). */
export function Tr({
  tint = false,
  className,
  ...rest
}: { tint?: boolean } & ComponentPropsWithoutRef<"tr">) {
  const names = [tint ? styles.tint : "", className ?? ""].filter(Boolean);
  return <tr className={names.length ? names.join(" ") : undefined} {...rest} />;
}

type CellExtras = { sticky?: boolean; numeric?: boolean };

function cellClass({ sticky, numeric }: CellExtras, extra?: string): string | undefined {
  const names = [sticky ? styles.sticky : "", numeric ? styles.numeric : "", extra ?? ""].filter(
    Boolean,
  );
  return names.length ? names.join(" ") : undefined;
}

export function Th({
  sticky,
  numeric,
  className,
  ...rest
}: CellExtras & ComponentPropsWithoutRef<"th">) {
  return <th className={cellClass({ sticky, numeric }, className)} {...rest} />;
}

export function Td({
  sticky,
  numeric,
  className,
  ...rest
}: CellExtras & ComponentPropsWithoutRef<"td">) {
  return <td className={cellClass({ sticky, numeric }, className)} {...rest} />;
}
