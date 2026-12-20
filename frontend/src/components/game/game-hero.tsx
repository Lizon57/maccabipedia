import { Fragment, type ReactNode } from "react";
import { FactsList } from "@/components/ui/facts-list";
import { MaybeLink } from "@/components/ui/maybe-link";
import { PageColumn } from "@/components/ui/page-column";
import type { Sport } from "@/lib/api/types";
import { type GameHeroModel, type HeroSide, nameParts } from "@/lib/game";
import styles from "./game-hero.module.css";
import { SPORT_ART } from "./sport-art";

type Props = {
  model: GameHeroModel;
  sport: Sport;
  /** Shown in the top row on the end side, facing the breadcrumb. Hidden below 48rem. */
  topEnd?: ReactNode;
};

const CRUMB_CLASS = {
  sport: styles.crumbSport,
  season: styles.crumbSeason,
  competition: styles.crumbCompetition,
} as const;

const TITLE_ID = "game-title";

function ScoreBox({ side, hasScore }: { side: HeroSide; hasScore: boolean }) {
  const cls = side.winner ? `${styles.box} ${styles.winner}` : styles.box;
  return (
    <span className={cls} dir="ltr">
      {hasScore ? side.score : "–"}
    </span>
  );
}

function Team({ side, area }: { side: HeroSide; area: string }) {
  return (
    <div className={`${styles.team} ${area}`}>
      <p className={styles.name}>
        {nameParts(side.name).map((part, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are a fixed split of one name
          <Fragment key={i}>
            {i > 0 && <wbr />}
            {part}
          </Fragment>
        ))}
      </p>
    </div>
  );
}

/** The top of the game page: full-bleed navy band, the winner's score box in yellow. */
export function GameHero({ model, sport, topEnd }: Props) {
  const art = SPORT_ART[sport];
  const hasScore = model.home.score !== null && model.away.score !== null;
  return (
    <section className={styles.band} aria-labelledby={TITLE_ID}>
      {art && (
        <div className={styles.art} aria-hidden="true">
          <div className={styles.artWide}>{art.wide}</div>
          <div className={styles.artPhone}>{art.phone}</div>
        </div>
      )}
      <h1 id={TITLE_ID} className="sr-only">
        {model.h1}
      </h1>

      <PageColumn className={styles.main}>
        <div className={styles.top}>
          <div className={styles.topStart}>
            <nav aria-label="נתיב ניווט" className={styles.crumbs}>
              <ol>
                {model.breadcrumb.map((item) => (
                  <li key={item.kind} className={CRUMB_CLASS[item.kind]}>
                    <MaybeLink href={item.href} className={styles.crumbLink}>
                      {item.label}
                    </MaybeLink>
                  </li>
                ))}
              </ol>
            </nav>
            <p className={styles.competition}>{model.competitionLine}</p>
          </div>
          {topEnd ? <div className={styles.topEnd}>{topEnd}</div> : null}
        </div>

        <div className={styles.row}>
          <Team side={model.home} area={styles.home ?? ""} />
          <div className={styles.scoreArea}>
            <p
              className={`${styles.score} ${model.longScore ? styles.long : ""}`}
              aria-hidden="true"
            >
              <ScoreBox side={model.home} hasScore={hasScore} />
              <span className={styles.colon}>:</span>
              <ScoreBox side={model.away} hasScore={hasScore} />
            </p>
          </div>
          <Team side={model.away} area={styles.away ?? ""} />
          <div className={styles.resultArea}>
            <p className={styles.result}>
              <span className={styles.line} aria-hidden="true" />
              {model.resultText}
              <span className={styles.line} aria-hidden="true" />
            </p>
            {model.note && <p className={styles.note}>{model.note}</p>}
          </div>
        </div>
      </PageColumn>

      <div className={styles.facts}>
        <PageColumn className={styles.factsColumn}>
          <FactsList items={model.facts} tone="navy" columns={{ phone: 2, wide: 5 }} />
        </PageColumn>
      </div>
    </section>
  );
}
