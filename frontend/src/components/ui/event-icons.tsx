import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./event-icons.module.css";

// The boxscore's inline SVGs (T15; T20 decides a shared icon registry). Drawn in the designs'
// sizes; colours come from role classes in event-icons.module.css, so no colour is written here.
// Pass `label` for an icon that stands alone: it becomes the accessible name. Without it the icon
// is decorative (the text next to it already says the same).

export type EventIconKind =
  | "goal"
  | "assist"
  | "yellow-card"
  | "red-card"
  | "second-yellow"
  | "sub-in"
  | "sub-out"
  | "sub-swap"
  | "glove"
  | "captain";

type Drawing = { width: number; height: number; viewBox: string; body: ReactNode };

const yellowCard = (
  <rect className={styles["yellow-card"]} x="1.5" y="1.5" width="9" height="13" rx="1.5" />
);
const redCard = (
  <rect className={styles["red-card"]} x="1.5" y="1.5" width="9" height="13" rx="1.5" />
);

const arrowUp = (x: number) => (
  <path className={cx(styles.arrow, styles["arrow-in"])} d={`M${x} 14V3M${x - 4} 7l4-4 4 4`} />
);
const arrowDown = (x: number) => (
  <path className={cx(styles.arrow, styles["arrow-out"])} d={`M${x} 2v11M${x - 4} 9l4 4 4-4`} />
);

const DRAWINGS: Record<Exclude<EventIconKind, "second-yellow">, Drawing> = {
  goal: {
    width: 15,
    height: 15,
    viewBox: "0 0 16 16",
    body: (
      <>
        <circle className={styles.ring} cx="8" cy="8" r="6.5" />
        <path className={styles["ball-patch"]} d="M8 5.2l2.6 1.9-1 3h-3.2l-1-3z" />
      </>
    ),
  },
  assist: {
    width: 15,
    height: 15,
    viewBox: "0 0 16 16",
    body: (
      <path
        className={styles.assist}
        d="M2.5 12.5c1.5-5 4.5-8 10-8.5M12.5 4l-3.2-1M12.5 4l-1.3 3"
      />
    ),
  },
  "yellow-card": { width: 10, height: 14, viewBox: "0 0 12 16", body: yellowCard },
  "red-card": { width: 10, height: 14, viewBox: "0 0 12 16", body: redCard },
  "sub-in": { width: 13, height: 15, viewBox: "0 0 14 16", body: arrowUp(7) },
  "sub-out": { width: 13, height: 15, viewBox: "0 0 14 16", body: arrowDown(7) },
  // The mark on the bar and in the legend: one arrow in, one out, side by side.
  "sub-swap": {
    width: 17,
    height: 17,
    viewBox: "0 0 18 18",
    body: (
      <>
        <path className={cx(styles.arrow, styles["arrow-in"])} d="M5 15V4M2 7l3-3 3 3" />
        <path className={cx(styles.arrow, styles["arrow-out"])} d="M13 3v11M10 11l3 3 3-3" />
      </>
    ),
  },
  glove: {
    width: 16,
    height: 16,
    viewBox: "0 0 16 16",
    body: (
      <>
        <path
          className={styles.glove}
          d="M5 15v-3L3 8.6a1.1 1.1 0 0 1 1.9-1.1L6 9V3.6a1 1 0 0 1 2 0V8V2.6a1 1 0 0 1 2 0V8V3.6a1 1 0 0 1 2 0V11c0 2.3-1.4 4-3.5 4z"
        />
        <path className={styles["glove-cuff"]} d="M5.2 12.6h6.3" />
      </>
    ),
  },
  captain: {
    width: 18,
    height: 14,
    viewBox: "0 0 18 14",
    body: (
      <>
        <rect className={styles.armband} x="1" y="2" width="16" height="10" rx="2.5" />
        <text className={styles["armband-letter"]} x="9" y="10.6" textAnchor="middle">
          C
        </text>
      </>
    ),
  },
};

type Props = {
  kind: EventIconKind;
  /** The accessible name of an icon that stands alone. Omit for a decorative icon. */
  label?: string;
  /** Multiplies the design size (the bar's marks are a little larger than the table's). */
  scale?: number;
};

function Svg({ drawing, label, scale }: { drawing: Drawing; label?: string; scale: number }) {
  return (
    <svg
      className={styles.icon}
      width={drawing.width * scale}
      height={drawing.height * scale}
      viewBox={drawing.viewBox}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {drawing.body}
    </svg>
  );
}

/** One boxscore icon. A second yellow is the yellow and the red card side by side. */
export function EventIcon({ kind, label, scale = 1 }: Props) {
  if (kind === "second-yellow") {
    const pair = (
      <>
        <Svg drawing={DRAWINGS["yellow-card"]} scale={scale} />
        <Svg drawing={DRAWINGS["red-card"]} scale={scale} />
      </>
    );
    return label ? (
      <span className={styles.pair} role="img" aria-label={label}>
        {pair}
      </span>
    ) : (
      <span className={styles.pair} aria-hidden="true">
        {pair}
      </span>
    );
  }
  return <Svg drawing={DRAWINGS[kind]} label={label} scale={scale} />;
}
