import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import type { TileKind } from "@/lib/labels";
import styles from "./collect-art.module.css";

// The seven drawings of the collectible tiles (T66, T68, T51): flat, coloured by role classes, no
// gradients and no ids. They name no club, date or sport, so they fit every opponent page.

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

/** The sticker (the player page's stickers and cards, T51): a card with a white edge, blue rays, a
 * bust in a yellow shirt, a navy name bar and a peeled corner. */
function Sticker() {
  return (
    <svg viewBox="0 0 300 400" aria-hidden="true" className={styles.sticker}>
      <path
        d="M14 0h272a14 14 0 0 1 14 14v306l-80 80H14a14 14 0 0 1-14-14V14A14 14 0 0 1 14 0z"
        className={styles.white}
      />
      <path d="M20 20h260v292l-68 68H20z" className={styles.blue} />
      <path
        d="M150 180L20 60V20h50zM150 180L120 20h60zM150 180L230 20h50v40zM150 180L280 130v70zM150 180L20 130v70z"
        className={styles["white-faint"]}
      />
      <path d="M52 318c0-74 42-104 98-104s98 30 98 104z" className={styles.yellow} />
      <path d="M124 190h52v34q-26 26-52 0z" className={styles.pale} />
      <path d="M116 222q34 34 68 0l10 6q-44 46-88 0z" className={styles.navy} />
      <ellipse cx="150" cy="142" rx="44" ry="54" className={styles.pale} />
      <path
        d="M104 142c-8-60 20-78 48-78s54 20 44 78c-6-24-16-36-26-38-22 6-44 4-54-2-6 10-10 20-12 40z"
        className={styles.navy}
      />
      <path d="M20 306h260v6l-52 52H20z" className={styles.navy} />
      <path d="M20 306h260" className={styles["line-yellow"]} />
      <text x="118" y="348" className={cx(styles.word, styles["on-blue"])} fontSize="32">
        מכבי
      </text>
      <path d="M300 320l-80 80q12-36-2-66 42 8 82-14z" className={styles.pale} />
      <path d="M300 320l-80 80q12-36-2-66 42 8 82-14z" className={styles.peel} />
    </svg>
  );
}

/** Photographs (the player page's photos tile, T51): a print over a yellow one, a pitch under
 * floodlights, a player with raised arms. */
function Photo() {
  return (
    <svg viewBox="0 0 400 320" aria-hidden="true" className={styles.photo}>
      <g transform="rotate(-9 200 160)">
        <rect x="40" y="26" width="320" height="252" rx="6" className={styles.yellow} />
      </g>
      <rect x="44" y="30" width="320" height="260" rx="6" className={styles.white} />
      <rect x="62" y="48" width="284" height="200" className={styles.blue} />
      <path d="M62 150h284v98H62z" className={styles.navy} />
      <path d="M62 176q142-34 284 0v72H62z" className={styles.blue} />
      <path d="M62 176q142-34 284 0" className={styles["line-white"]} />
      <path d="M72 134h270M79 148h260M72 162h40M300 162h40" className={styles.crowd} />
      <path d="M92 128V72M316 128V72" className={styles.pole} />
      <rect x="76" y="58" width="32" height="18" rx="3" className={styles.yellow} />
      <rect x="300" y="58" width="32" height="18" rx="3" className={styles.yellow} />
      <path
        d="M204 116q26 0 26 34v34l14 46h-18l-22-42-22 42h-18l14-46v-34q0-34 26-34z"
        className={styles.yellow}
      />
      <path d="M182 132l-28-34 8-7 32 30zM226 132l28-34-8-7-32 30z" className={styles.yellow} />
      <circle cx="204" cy="98" r="15" className={styles.pale} />
    </svg>
  );
}

export const COLLECT_ART: Record<TileKind, ReactNode> = {
  sticker: <Sticker />,
  photo: <Photo />,
  record: <Record />,
  poster: <Poster />,
  ticket: <Ticket />,
  program: <Program />,
  scarf: <Scarf />,
};
