import { Fragment, type ReactNode } from "react";
import { FactsList } from "@/components/ui/facts-list";
import { HeroBand } from "@/components/ui/hero-band";
import { NameLink } from "@/components/ui/links/name-link";
import { TrophyIcon } from "@/components/ui/trophy-icon";
import type { Sport } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import type { BreadcrumbItem, GameHeroModel, HeroSide } from "@/lib/game/hero";
import { nameParts } from "@/lib/name-parts";
import styles from "./game-hero.module.css";

type Props = {
  model: GameHeroModel;
  sport: Sport;
  /** Shown in the top row on the end side, facing the breadcrumb. Hidden below 48rem. */
  topEnd?: ReactNode;
};

/** The competition is in the yellow line already: phones show sport and season only. */
function toCrumb(item: BreadcrumbItem): CrumbItem {
  return {
    key: item.kind,
    label: item.label,
    href: item.href,
    phoneHidden: item.kind === "competition",
    plain: item.plain,
  };
}

const TITLE_ID = "game-title";

/** A fact with a page (the venue) is its link. */
function toFact({ label, value, href }: GameHeroModel["facts"][number]) {
  return {
    label,
    value:
      value === null || href === undefined ? (
        value
      ) : (
        <NameLink href={href} cover>
          {value}
        </NameLink>
      ),
  };
}

function ScoreBox({ side, hasScore }: { side: HeroSide; hasScore: boolean }) {
  const cls = cx(styles.box, side.winner && styles.winner);
  return (
    <span className={cls} dir="ltr">
      {hasScore ? side.score : "–"}
    </span>
  );
}

function Team({ side, area }: { side: HeroSide; area: string }) {
  return (
    <div className={cx(styles.team, side.title !== null && styles.titled, area)}>
      <p className={styles.name}>
        <NameLink href={side.href}>
          {nameParts(side.name).map((part, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: parts are a fixed split of one name
            <Fragment key={i}>
              {i > 0 && <wbr />}
              {part}
            </Fragment>
          ))}
        </NameLink>
      </p>
      {side.title !== null && (
        <p className={styles.pill}>
          <TrophyIcon className={styles["pill-icon"]} />
          {side.title}
        </p>
      )}
    </div>
  );
}

/** The top of the game page: full-bleed navy band, the winner's score box in yellow. */
export function GameHero({ model, sport, topEnd }: Props) {
  const hasScore = model.home.score !== null && model.away.score !== null;
  return (
    <HeroBand
      sport={sport}
      labelledBy={TITLE_ID}
      crumbs={model.breadcrumb.map(toCrumb)}
      accent={
        <span className={styles.competition}>
          <NameLink href={model.competition.href}>{model.competition.name}</NameLink>
          {model.competition.rest}
        </span>
      }
      topEnd={topEnd}
      facts={
        <FactsList items={model.facts.map(toFact)} tone="navy" columns={{ phone: 3, wide: 5 }} />
      }
    >
      <h1 id={TITLE_ID} className="sr-only">
        {model.h1}
      </h1>
      <div className={styles.row}>
        <Team side={model.home} area={styles.home ?? ""} />
        <div className={styles["score-area"]}>
          <p className={cx(styles.score, model.longScore && styles.long)} aria-hidden="true">
            <ScoreBox side={model.home} hasScore={hasScore} />
            <span className={styles.colon}>:</span>
            <ScoreBox side={model.away} hasScore={hasScore} />
          </p>
        </div>
        <Team side={model.away} area={styles.away ?? ""} />
        <div className={styles["result-area"]}>
          <p className={styles.result}>
            <span className={styles.line} aria-hidden="true" />
            {model.resultText}
            <span className={styles.line} aria-hidden="true" />
          </p>
          {model.note && <p className={styles.note}>{model.note}</p>}
        </div>
      </div>
    </HeroBand>
  );
}
