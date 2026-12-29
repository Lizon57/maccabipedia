import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { ICON_LABEL } from "@/lib/labels";
import type { IconKind } from "@/lib/legend";
import styles from "./player-icons.module.css";

// The squad's four profile icons and the no-photo silhouettes (T30), drawn here as inline SVG
// (the wiki's PNGs have no known source; T20 merges the icon sets later). Colours are role
// classes in player-icons.module.css. An icon always has its name: the legend and the card
// read it, so colour and shape are never the only sign.

// All glyphs are drawn in a 20 x 20 box on a disc of radius 10.
const GLYPHS: Record<IconKind, ReactNode> = {
  // An armband: two stripes with a C between them.
  captain: (
    <>
      <rect className={styles.glyph} x="4" y="5.5" width="12" height="1.8" rx="0.5" />
      <rect className={styles.glyph} x="4" y="12.7" width="12" height="1.8" rx="0.5" />
      <path className={styles["glyph-stroke"]} d="M12.2 8.9a2.4 2.4 0 1 0 0 2.2" />
    </>
  ),
  // A house.
  home: (
    <>
      <path className={styles.glyph} d="M10 4.3 3.8 9.8h1.7v5.4h3.2v-3.6h2.6v3.6h3.2V9.8h1.7z" />
      <rect className={styles.glyph} x="12.8" y="4.6" width="1.5" height="2.8" />
    </>
  ),
  // A star of David: two triangles.
  naturalized: (
    <>
      <path className={styles["glyph-stroke"]} d="M10 3.7 15.4 13H4.6z" />
      <path className={styles["glyph-stroke"]} d="M10 16.3 4.6 7H15.4z" />
    </>
  ),
  // A globe: a circle, a meridian and two parallels.
  foreign: (
    <>
      <circle className={styles["glyph-stroke"]} cx="10" cy="10" r="5.4" />
      <path
        className={styles["glyph-stroke"]}
        d="M10 4.6c-2.2 1.6-2.2 9.2 0 10.8 2.2-1.6 2.2-9.2 0-10.8M4.7 10h10.6"
      />
    </>
  ),
};

/** A 20px disc icon. Pass `named` when it stands alone (the legend's words sit beside it). */
export function PlayerIcon({
  kind,
  named = true,
  className,
}: {
  kind: IconKind;
  named?: boolean;
  className?: string;
}) {
  const label = ICON_LABEL[kind];
  return (
    <svg
      className={cx(styles.disc, className)}
      viewBox="0 0 20 20"
      role={named ? "img" : undefined}
      aria-label={named ? label : undefined}
      aria-hidden={named ? undefined : true}
      focusable="false"
    >
      <circle className={styles["disc-bg"]} cx="10" cy="10" r="10" />
      {GLYPHS[kind]}
    </svg>
  );
}

/** A head and shoulders, drawn round the point (28, 28): the one shape of every silhouette. */
const PERSON = (
  <>
    <circle className={styles["silhouette-shape"]} cx="28" cy="22" r="9.5" />
    <path
      className={styles["silhouette-shape"]}
      d="M9.5 46c2.5-9 10-13 18.5-13s16 4 18.5 13a28 28 0 0 1-37 0z"
    />
  </>
);

/** The round no-photo silhouette of a coach; its size is the CSS's (40, 56 or 96px). */
export function CoachSilhouette({ className }: { className?: string }) {
  return (
    <svg
      className={cx(styles.silhouette, className)}
      viewBox="0 0 56 56"
      aria-hidden="true"
      focusable="false"
    >
      <circle className={styles["silhouette-bg"]} cx="28" cy="28" r="28" />
      {PERSON}
    </svg>
  );
}

/** The same person with no disc, cut flat at the shoulders: it stands on the foot of a photo's
 * box (the players portal). */
export function PlayerSilhouette({ className }: { className?: string }) {
  return (
    <svg
      className={cx(styles.silhouette, className)}
      viewBox="-4 10 64 36"
      aria-hidden="true"
      focusable="false"
    >
      {PERSON}
    </svg>
  );
}
