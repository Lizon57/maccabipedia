import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import type { TileKind } from "@/lib/labels";
import styles from "./collect-art.module.css";

// The five drawings of the collectible tiles (T66, T68): flat, coloured by role classes, no gradients
// and no ids. They name no club, date or sport, so they fit every opponent page.

const RAYS =
  "M150 206L570 206L555.7 314.7zM150 206L513.7 416L447 503zM150 206L360 569.7L258.7 611.7zM150 206L150 626L41.3 611.7zM150 206L-60 569.7L-147 503zM150 206L-213.7 416L-255.7 314.7zM150 206L-270 206L-255.7 97.3zM150 206L-213.7 -4L-147 -91zM150 206L-60 -157.7L41.3 -199.7zM150 206L150 -214L258.7 -199.7zM150 206L360 -157.7L447 -91zM150 206L513.7 -4L555.7 97.3z";
const WAVES =
  "M112 14q50-14 100 0t100 0 100 0M112 36q50-14 100 0t100 0 100 0M112 58q50-14 100 0t100 0 100 0M112 80q50-14 100 0t100 0 100 0M112 102q50-14 100 0t100 0 100 0M112 124q50-14 100 0t100 0 100 0M112 146q50-14 100 0t100 0 100 0M112 168q50-14 100 0t100 0 100 0M112 190q50-14 100 0t100 0 100 0";
const BARS =
  "M134 152h3v26h-3zM140 152h2v26h-2zM145 152h5v26h-5zM153 152h2v26h-2zM158 152h3v26h-3zM164 152h6v26h-6zM173 152h2v26h-2zM178 152h4v26h-4zM185 152h2v26h-2zM190 152h5v26h-5zM198 152h3v26h-3zM204 152h2v26h-2zM209 152h4v26h-4z";
const FRINGE =
  "M4 0q-3 14 0 27M12 0q3 14 0 27M20 0q-3 14 0 27M28 0q3 14 0 27M36 0q-3 14 0 27M44 0q3 14 0 27M52 0q-3 14 0 27M60 0q3 14 0 27M68 0q-3 14 0 27M76 0q3 14 0 27M84 0q-3 14 0 27";

/** The poster: yellow with rays, the club's name on a white disc, a navy foot. */
function Poster() {
  return (
    <svg viewBox="0 0 300 420" aria-hidden="true" className={styles.poster}>
      <rect width="300" height="420" className={styles.yellow} />
      <path d={RAYS} className={styles["white-soft"]} />
      <circle cx="150" cy="206" r="84" className={styles.white} />
      <circle cx="150" cy="206" r="72" className={styles["ring-navy"]} />
      <text x="150" y="224" className={cx(styles.word, styles.navy)} fontSize="54">
        מכבי
      </text>
      <path d="M0 316l300-22v126H0z" className={styles.blue} />
      <path d="M0 330l300-22v112H0z" className={styles.navy} />
      <path d="M0 372l300-22" className={styles["line-yellow"]} />
    </svg>
  );
}

/** The ticket: yellow, a navy stub with its tear line, notches, wavy lines and a bar code. */
function Ticket() {
  return (
    <svg viewBox="0 0 440 200" aria-hidden="true" className={styles.ticket}>
      <path
        d="M0 0h104a8 8 0 0 0 16 0h320v84a16 16 0 0 0 0 32v84H120a8 8 0 0 0-16 0H0v-84a16 16 0 0 0 0-32z"
        className={styles.yellow}
      />
      <path d={WAVES} className={styles.waves} />
      <path
        d="M0 0h104a8 8 0 0 0 8 8v184a8 8 0 0 0-8 8H0v-84a16 16 0 0 0 0-32z"
        className={styles.navy}
      />
      <path d="M104 16v168" className={styles.tear} />
      <text
        x="420"
        y="82"
        className={cx(styles.word, styles.navy, styles["word-end"])}
        fontSize="40"
      >
        מכבי תל אביב
      </text>
      <path d="M284 104h136" className={styles["line-navy"]} />
      <path d={BARS} className={styles.navy} />
    </svg>
  );
}

/** The programme: white paper, a blue head with its title, a dotted disc. */
function Program() {
  return (
    <svg viewBox="0 0 300 400" aria-hidden="true" className={styles.program}>
      <rect width="300" height="400" className={styles.white} />
      <rect x="12" y="12" width="276" height="376" className={styles["frame-blue"]} />
      <rect x="20" y="20" width="260" height="74" className={styles.blue} />
      <text x="150" y="68" className={cx(styles.word, styles["on-blue"])} fontSize="31">
        תוכניית המשחק
      </text>
      <g className={styles.dots}>
        <circle cx="150" cy="212" r="0.1" pathLength="1" strokeWidth="10" />
        <circle cx="150" cy="212" r="16" pathLength="8" strokeWidth="9" />
        <circle cx="150" cy="212" r="32" pathLength="16" strokeWidth="8" />
        <circle cx="150" cy="212" r="48" pathLength="24" strokeWidth="7" />
        <circle cx="150" cy="212" r="64" pathLength="32" strokeWidth="6" />
        <circle cx="150" cy="212" r="80" pathLength="40" strokeWidth="5" />
      </g>
      <path d="M20 322h260M20 340h170" className={styles["line-blue"]} />
      <path d="M20 358h110" className={styles["line-yellow"]} />
    </svg>
  );
}

/** The scarf: two yellow tails with blue stripes and fringe, a word on the front one. */
function Scarf() {
  return (
    <svg viewBox="0 0 220 400" aria-hidden="true" className={styles.scarf}>
      <g transform="translate(104 8)">
        <rect width="88" height="300" className={styles.blue} />
        <path
          d="M0 30h88v10H0zM0 50h88v10H0zM0 236h88v12H0zM0 264h88v12H0z"
          className={styles.yellow}
        />
        <path d={FRINGE} transform="translate(0 300)" className={styles["fringe-blue"]} />
      </g>
      <g transform="translate(28 8)">
        <rect width="88" height="354" className={styles.yellow} />
        <path
          d="M0 30h88v10H0zM0 50h88v10H0zM0 290h88v12H0zM0 318h88v12H0z"
          className={styles.blue}
        />
        <path d={FRINGE} transform="translate(0 354)" className={styles["fringe-yellow"]} />
        <text
          x="44"
          y="185"
          transform="rotate(-90 44 170)"
          className={cx(styles.word, styles.navy)}
          fontSize="44"
        >
          צהוב עולה
        </text>
      </g>
      <path d="M28 20q0-20 24-20h116q24 0 24 20v8q-82 12-164 0z" className={styles.yellow} />
    </svg>
  );
}

/** The record (the songs tile): a navy disc with fine grooves, a yellow label and its hole. */
function Record() {
  return (
    <svg viewBox="0 0 300 300" aria-hidden="true" className={styles.record}>
      <circle cx="150" cy="150" r="148" className={styles.navy} />
      <circle cx="150" cy="150" r="124" className={styles.groove} />
      <circle cx="150" cy="150" r="104" className={styles.groove} />
      <circle cx="150" cy="150" r="84" className={styles.groove} />
      <path d="M150 22a128 128 0 0 1 110 62" className={styles.shine} />
      <circle cx="150" cy="150" r="56" className={styles.yellow} />
      <circle cx="150" cy="150" r="40" className={styles["ring-navy"]} />
      <circle cx="150" cy="150" r="9" className={styles.blue} />
    </svg>
  );
}

export const COLLECT_ART: Record<TileKind, ReactNode> = {
  record: <Record />,
  poster: <Poster />,
  ticket: <Ticket />,
  program: <Program />,
  scarf: <Scarf />,
};
