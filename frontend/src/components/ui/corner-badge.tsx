import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./corner-badge.module.css";

// The corner is drawn in units where the badge is 24 across; the CSS scales it to the badge.
const BADGE = 24;
/** How far the badge stands out past the card's sides. Keep equal to `--out` in the CSS. */
const OUT = 4;
/** The clear ring between the badge and the card's edge. */
const GAP = 2.5;
/** The rounding where the notch meets the card's straight edges. */
const FILLET = 5;
/** The drawn square, a little past the notch. Keep equal to `--box` in the CSS. */
const BOX = 29;
/** The edge line is 1px wide, so its middle runs half a pixel inside the card. */
const EDGE = 0.5;

const round = (n: number) => Math.round(n * 100) / 100;

/** The card's edge round the badge, in the box's top left corner: along the top, a rounded turn
 * into the notch, round the badge, and a rounded turn out down the side. */
function edgePath(): string {
  const centre = BADGE / 2 - OUT;
  const notch = BADGE / 2 + GAP + EDGE;
  const reach = notch + FILLET;
  // The fillet's circle touches the straight edge and the notch's circle.
  const rise = EDGE + FILLET - centre;
  const along = Math.sqrt(reach ** 2 - rise ** 2);
  const start = round(centre + along);
  const near = round(centre + (rise * notch) / reach);
  const far = round(centre + (along * notch) / reach);
  const turn = `A${FILLET} ${FILLET} 0 0 0`;
  return `M${BOX} ${EDGE}H${start}${turn} ${far} ${near}A${notch} ${notch} 0 0 1 ${near} ${far}${turn} ${EDGE} ${start}V${BOX}`;
}

const EDGE_PATH = edgePath();

/** A round badge on a card's top end corner (the left), with the card's edge curving in round it. It draws the
 * card's surface too: the card adds `cornerCard` to its class, gives the `--corner-*` colours and
 * radius (see the CSS), and puts this first inside itself. */
export function CornerBadge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={styles.root}>
      <span className={styles.surface} />
      <svg className={styles.corner} viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        <path className={styles.fill} d={`${EDGE_PATH}H${BOX}Z`} />
        <path className={styles.edge} d={EDGE_PATH} />
      </svg>
      <span className={cx(styles.badge, className)}>{children}</span>
    </span>
  );
}

/** The class of a card that holds a `CornerBadge`. */
export const cornerCard = styles.card;
