import type { ReactNode } from "react";
import { ResultBar, ResultSwatch } from "@/components/ui/result-bar";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { DUEL, OTHER_CLUBS, PICKED, STEPS } from "@/lib/games-search/banner";
import { ALL_GAMES, inName, OFFICIAL_WORD } from "@/lib/games-search/words";
import { SPORT_LABEL } from "@/lib/labels";
import styles from "./guide.module.css";

const Blue = ({ children }: { children: ReactNode }) => (
  <span className={styles.word}>{children}</span>
);

const sentenceStart = (
  <>
    {ALL_GAMES} {OFFICIAL_WORD} <Blue>{inName(SPORT_LABEL.football)}</Blue>
  </>
);

/** The drawings of the banner's slides, by their keys: the page's own parts, so they stay sharp. */
export function guideDrawings(): Readonly<Record<string, ReactNode>> {
  return {
    sentence: (
      <div className={styles.card}>
        <p className={styles.sentence}>
          {sentenceStart} נגד{" "}
          <span className={styles.picked}>
            {PICKED}
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M5 3l14 8-6 1.6L10 19z" />
            </svg>
          </span>
        </p>
        <ul className={styles.pills}>
          {OTHER_CLUBS.map(({ name, games }) => (
            <li key={name}>
              {name} <small>{formatNumber(games)}</small>
            </li>
          ))}
        </ul>
      </div>
    ),
    plus: (
      <ol className={styles.steps}>
        {STEPS.map(({ text, games }) => (
          <li key={text}>
            <span>{text}</span>
            <b>{formatNumber(games)}</b>
          </li>
        ))}
      </ol>
    ),
    record: (
      <div className={cx(styles.card, styles.record)}>
        <p className={styles.duel}>{DUEL.title}</p>
        <div className={styles.figures}>
          <span className={styles.total}>
            <b>{formatNumber(DUEL.games)}</b>
            <span>משחקים</span>
          </span>
          <span>
            <b>{formatNumber(DUEL.wins)}</b>
            <span>
              <ResultSwatch kind="win" />
              ניצחונות
            </span>
          </span>
          <span>
            <b>{formatNumber(DUEL.losses)}</b>
            <span>
              <ResultSwatch kind="loss" />
              הפסדים
            </span>
          </span>
        </div>
        <ResultBar
          parts={[
            { key: "win", grow: DUEL.wins },
            { key: "loss", grow: DUEL.losses },
          ]}
          unknown={0}
        />
      </div>
    ),
    question: (
      <div className={cx(styles.card, styles.asks)}>
        <span className={styles.mark}>?</span>
        <p className={styles.sentence}>
          {sentenceStart} <Blue>במפעלים בינלאומיים</Blue> <Blue>בחוץ</Blue>{" "}
          <Blue>שנגמרו בניצחון</Blue>
        </p>
      </div>
    ),
  };
}
