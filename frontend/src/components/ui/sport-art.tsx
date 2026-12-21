import type { ReactNode } from "react";
import type { Sport } from "@/lib/api/types";

// Faint line-art behind the hero, one per sport. Drawn in `currentColor` (the hero sets the
// colour and the ~9% opacity). Decorative: the wrapper in ui/hero-band.tsx hides it from screen
// readers. `wide` is for 48rem and up, `phone` below; the hero shows one of them by CSS.

const SVG_PROPS = {
  focusable: false,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  preserveAspectRatio: "xMidYMid slice",
  width: "100%",
  height: "100%",
} as const;

function wide(children: ReactNode): ReactNode {
  return (
    <svg aria-hidden="true" {...SVG_PROPS} viewBox="0 0 1280 330">
      {children}
    </svg>
  );
}

function phone(children: ReactNode): ReactNode {
  return (
    <svg aria-hidden="true" {...SVG_PROPS} viewBox="0 0 390 330">
      {children}
    </svg>
  );
}

const FOOTBALL = {
  wide: wide(
    <>
      <line x1="640" y1="0" x2="640" y2="330" />
      <circle cx="640" cy="165" r="110" />
      <rect x="-60" y="60" width="200" height="210" />
      <rect x="1140" y="60" width="200" height="210" />
    </>,
  ),
  phone: phone(
    <>
      <line x1="195" y1="0" x2="195" y2="330" />
      <circle cx="195" cy="190" r="80" />
    </>,
  ),
};

const BASKETBALL = {
  wide: wide(
    <>
      <line x1="640" y1="0" x2="640" y2="330" />
      <circle cx="640" cy="165" r="70" />
      <path d="M0 20 h120 a145 145 0 0 1 0 290 h-120" />
      <path d="M1280 20 h-120 a145 145 0 0 0 0 290 h120" />
    </>,
  ),
  phone: phone(
    <>
      <line x1="195" y1="0" x2="195" y2="330" />
      <circle cx="195" cy="190" r="50" />
    </>,
  ),
};

const VOLLEYBALL = {
  wide: wide(
    <>
      <line x1="640" y1="0" x2="640" y2="330" strokeWidth="6" />
      <line x1="420" y1="0" x2="420" y2="330" />
      <line x1="860" y1="0" x2="860" y2="330" />
    </>,
  ),
  phone: phone(<line x1="195" y1="0" x2="195" y2="330" strokeWidth="5" />),
};

/** `null` = a plain band. A Record over Sport: handball fails `tsc` until it is handled. */
export const SPORT_ART: Record<Sport, { wide: ReactNode; phone: ReactNode } | null> = {
  football: FOOTBALL,
  basketball: BASKETBALL,
  volleyball: VOLLEYBALL,
};
