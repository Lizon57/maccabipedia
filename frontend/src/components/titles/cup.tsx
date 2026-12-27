import type { ReactNode } from "react";
import type { CupName } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import styles from "./cup.module.css";

const GOLD: readonly CupName[] = ["plate", "international", "other"];
const SILVER: readonly CupName[] = ["state_cup", "super_cup"];

const id = (cup: CupName) => `cup-${cup}`;

function Gradient({ name, stops }: { name: string; stops: readonly string[] }) {
  return (
    <linearGradient id={name} x1="0" x2="1">
      {stops.map((stop, index) => (
        <stop key={stop} offset={[0, 0.35, 0.75, 1][index]} className={styles[stop]} />
      ))}
    </linearGradient>
  );
}

// The five drawings, 60 by 76. A plate (a championship), a two-handled silver cup (the State Cup),
// a silver bowl (a super cup), a big-eared gold cup (international) and a small gold one.
const DRAWINGS: Record<CupName, ReactNode> = {
  plate: (
    <>
      <rect x="17" y="66" width="26" height="8" rx="2" fill="url(#cup-base)" />
      <path d="M30 60l-9 6h18z" className={styles["gold-edge"]} />
      <circle cx="30" cy="32" r="29" fill="url(#cup-gold)" />
      <circle cx="30" cy="32" r="22" className={styles.ring} />
      <path
        d="M30 14l5 12h-10zM30 50l5-12h-10z M14.5 23h31L30 46z M14.5 41h31L30 18z"
        className={styles.ink}
      />
      <path d="M9 24a23 23 0 0 1 12-13" className={styles.shine} strokeWidth="3" />
    </>
  ),
  state_cup: (
    <>
      <rect x="18" y="66" width="24" height="8" rx="2" fill="url(#cup-base)" />
      <path
        d="M14 10C2 8 0 28 17 34M46 10c12-2 14 18-3 24"
        fill="none"
        stroke="url(#cup-silver)"
        strokeWidth="4"
      />
      <path d="M12 5h36c0 24-5 38-18 38S12 29 12 5z" fill="url(#cup-silver)" />
      <path d="M27 42h6l2 14 6 6v4H19v-4l6-6z" fill="url(#cup-silver)" />
      <ellipse cx="30" cy="5" rx="18" ry="3" className={styles["silver-rim"]} />
      <path d="M18 11c0 12 2 20 6 25" className={styles.shine} strokeWidth="3" />
    </>
  ),
  international: (
    <>
      <rect x="17" y="68" width="26" height="6" rx="2" fill="url(#cup-base)" />
      <path
        d="M15 9C-5 6 2 40 21 44M45 9c20-3 13 31-6 35"
        fill="none"
        stroke="url(#cup-gold)"
        strokeWidth="5"
      />
      <path
        d="M17 3h26c-2 14 3 18 3 28 0 14-8 20-16 20s-16-6-16-20c0-10 5-14 3-28z"
        fill="url(#cup-gold)"
      />
      <path d="M26 50h8l1 10 7 5v3H18v-3l7-5z" fill="url(#cup-gold)" />
      <path d="M21 12c0 8-3 12-3 19" className={styles.shine} strokeWidth="3" />
    </>
  ),
  other: (
    <>
      <rect x="20" y="67" width="20" height="7" rx="2" fill="url(#cup-base)" />
      <path d="M17 16h26c0 18-4 26-13 26s-13-8-13-26z" fill="url(#cup-gold)" />
      <ellipse cx="30" cy="16" rx="13" ry="2.5" className={styles["gold-deep"]} />
      <path d="M28 41h4l1 18 5 5v3H22v-3l5-5z" fill="url(#cup-gold)" />
      <path d="M22 21c0 7 1 11 3 15" className={styles.shine} strokeWidth="2.5" />
    </>
  ),
  super_cup: (
    <>
      <rect x="17" y="67" width="26" height="7" rx="2" fill="url(#cup-base)" />
      <path d="M6 22h48c0 16-10 24-24 24S6 38 6 22z" fill="url(#cup-silver)" />
      <ellipse cx="30" cy="22" rx="24" ry="4" className={styles["silver-rim"]} />
      <path d="M27 45h6l2 12 6 6v4H19v-4l6-6z" fill="url(#cup-silver)" />
      <path d="M12 28c2 6 5 10 9 12" className={styles.shine} strokeWidth="3" />
    </>
  ),
};

/** The gradients and drawings a page uses, once: one hidden `<svg>` of no size (not `display: none`,
 * which kills gradients). Each cup of the page is then a `<use>` of it, so 58 cups are 58 short
 * tags and not 58 drawings. Only the kinds the page draws are defined. */
export function CupDefs({ kinds }: { kinds: readonly CupName[] }) {
  const used = [...new Set(kinds)];
  const gold = used.some((kind) => GOLD.includes(kind));
  const silver = used.some((kind) => SILVER.includes(kind));
  return (
    <svg className={styles.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {gold && <Gradient name="cup-gold" stops={["gold-1", "gold-2", "gold-3", "gold-4"]} />}
        {silver && (
          <Gradient name="cup-silver" stops={["silver-1", "silver-2", "silver-3", "silver-4"]} />
        )}
        <linearGradient id="cup-base" x1="0" x2="1">
          <stop offset="0" className={styles["base-1"]} />
          <stop offset="1" className={styles["base-2"]} />
        </linearGradient>
        {used.map((kind) => (
          <symbol key={kind} id={id(kind)} viewBox="0 0 60 76">
            {DRAWINGS[kind]}
          </symbol>
        ))}
      </defs>
    </svg>
  );
}

/** One cup, drawn from the page's `CupDefs`. Silent: the link or the words around it name the title. */
export function Cup({ kind, className }: { kind: CupName; className?: string }) {
  return (
    <svg
      className={cx(styles.cup, className)}
      viewBox="0 0 60 76"
      aria-hidden="true"
      focusable="false"
    >
      <use href={`#${id(kind)}`} />
    </svg>
  );
}
