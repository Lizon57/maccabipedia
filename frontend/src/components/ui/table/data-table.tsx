import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./data-table.module.css";
import { ScrollRegion } from "./scroll-region";
import { SideScroll } from "./side-scroll";

/** The one width a table keeps before it scrolls sideways (the 13-column basketball table): the
 * scroll hint shows until the table's box is this wide (a container query in the CSS). A table
 * with no minimum width (the basketball table on a phone) scrolls only if its content is wider
 * than its box, so its `SideScroll` hides the hint while it fits (`data-fits`). */
export const WIDE_TABLE = "820px";

type TableProps = {
  /** The table's name, read by screen readers (a hidden `<caption>`). */
  caption: string;
  /** A hint line above the table ("גללו את הטבלה הצידה לכל הנתונים"), shown below 48rem. Giving
   * `hint` or `minWidth` makes the table a focusable, named scroll region (the keyboard can
   * scroll it); without both it is a plain table that never scrolls. */
  hint?: string;
  /** A table whose content never needs more than 16rem (the season's tables, measured on every
   * season): the hint is hidden from the first paint once its box is 16rem wide, so nothing moves up
   * when the script finds that it fits. In rem, so a larger browser font, which makes the table
   * need more, keeps the hint longer. Without it the hint shows until the script has measured. */
  fitsFrom16rem?: boolean;
  /** The width the table keeps before it scrolls sideways (a CSS length, e.g. "820px"). The place
   * it stands in may ask for less on a phone: `--table-min` in its CSS. */
  minWidth?: typeof WIDE_TABLE;
  /** The tall form (T29): the table keeps a maximum height (560px, 440px on phones) and scrolls
   * inside both ways; the head row, the first column and the `<tfoot>` stay in view. A scroll
   * region, so it takes focus like one with a `hint`. */
  tall?: boolean;
  /** With `tall`, for a table of many rows: the browser draws it only when it is near the screen
   * (`content-visibility`), so the rows below the fold cost nothing at the first paint (T77). The
   * box keeps the height of a full tall table meanwhile, so use it only where the rows fill it. A caller
   * whose row count crosses the limit, or whose table turns tall and back, passes `false`, not
   * nothing: the plain box round the region then stays, so React keeps the region and its scroll
   * place when the class comes and goes. */
  deferred?: boolean;
  /** Keeps the scroll place on Back and forward under this key (the table must be `tall` or
   * have a `hint`, so it is a scroll region). */
  scrollKey?: string;
  /** With `scrollKey`: the table goes back to the top when this changes (a new filter makes a new
   * list), never at the first draw. */
  resetKey?: string;
  /** With `scrollKey`, for rows drawn in pieces (`useDrawnRows`): the end is near. */
  onNearEnd?: () => void;
  /** The number of rows with the head, when the table holds only some of them (`aria-rowcount`;
   * each row then says its `aria-rowindex`). */
  rowCount?: number;
  /** Text under the rows, inside the table's border and outside its sideways scroll (the notes of a
   * season table). */
  footer?: ReactNode;
  children: ReactNode;
};

/** The shared boxscore table: a scroll region around a `<table>` (navy head, hairline rows). Put
 * `<thead>`, `<tbody>` (and `<tfoot>`) inside; use `Tr`, `Th` and `Td` for tints, a sticky first
 * column and numeric cells. */
export function DataTable({
  caption,
  hint,
  fitsFrom16rem,
  minWidth,
  tall,
  deferred,
  scrollKey,
  resetKey,
  onNearEnd,
  rowCount,
  footer,
  children,
}: TableProps) {
  const scrolls = Boolean(hint || minWidth || tall);
  const framed = footer !== undefined;
  // With a footer the frame is drawn round both, so the box inside has no border of its own.
  const scrollClass = cx(styles.scroll, tall && styles.tall, framed && styles.bare);
  const table = (
    <table
      aria-rowcount={rowCount}
      className={styles.table}
      style={minWidth ? ({ "--table-wide": minWidth } as CSSProperties) : undefined}
    >
      <caption className="sr-only">{caption}</caption>
      {children}
    </table>
  );
  const body = scrolls ? (
    scrollKey !== undefined ? (
      <ScrollRegion
        scrollKey={scrollKey}
        className={scrollClass}
        label={caption}
        resetKey={resetKey}
        onNearEnd={onNearEnd}
      >
        {table}
      </ScrollRegion>
    ) : (
      <SideScroll className={scrollClass} label={caption}>
        {table}
      </SideScroll>
    )
  ) : (
    <div className={cx(styles.clip, framed && styles.bare)}>{table}</div>
  );
  // The wrapper, not the scroll region, is what the browser skips: an ordinary box keeps its scroll
  // offset, and `scrollTop` works on a region inside it (T77).
  const drawn =
    deferred !== undefined ? (
      <div className={tall && deferred ? styles.deferred : undefined}>{body}</div>
    ) : (
      body
    );
  return (
    <div className={styles.wrap}>
      {hint ? (
        <p
          className={cx(
            styles.hint,
            (minWidth || tall) && styles["hint-wide"],
            fitsFrom16rem && styles["hint-fits"],
          )}
        >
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
      {framed ? (
        <div className={styles.frame}>
          {drawn}
          <div className={styles.footer}>{footer}</div>
        </div>
      ) : (
        drawn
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
  return <tr className={cx(tint ? styles.tint : "", className) || undefined} {...rest} />;
}

type CellExtras = { sticky?: boolean; numeric?: boolean };

function cellClass({ sticky, numeric }: CellExtras, extra?: string): string | undefined {
  return cx(sticky && styles.sticky, numeric && styles.numeric, extra) || undefined;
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
