import type { ReactNode } from "react";
import { CountBox } from "@/components/ui/count-box";
import { CountLink } from "@/components/ui/count-link";
import { FactsList } from "@/components/ui/facts-list";
import { HeroBand } from "@/components/ui/hero-band";
import type { Sport } from "@/lib/api/types";
import { CURRENT_SEASON } from "@/lib/labels";
import type { SeasonHeroModel } from "@/lib/season/hero";
import styles from "./season-hero.module.css";
import { TitleShelf } from "./title-shelf";

type Props = {
  model: SeasonHeroModel;
  sport: Sport;
  /** The previous / next season links for the top row (hidden below 48rem). */
  topEnd?: ReactNode;
};

const TITLE_ID = "season-title";

/** The top of the season page: the navy band with the season's numbers, the titles box (only
 * when a title was won), the shelf of competitions and the facts strip. */
export function SeasonHero({ model, sport, topEnd }: Props) {
  const facts = model.facts?.map((fact) => ({
    label: fact.label,
    value: (
      <bdi dir="ltr">
        <CountLink href={fact.href ?? null} text={fact.value} />
      </bdi>
    ),
  }));
  return (
    <HeroBand
      sport={sport}
      labelledBy={TITLE_ID}
      crumbs={model.breadcrumb}
      accent={model.span}
      accentTone="white"
      topEnd={topEnd}
      facts={
        facts && <FactsList items={facts} tone="navy" columns={{ phone: 3, wide: facts.length }} />
      }
    >
      <div className={styles.row}>
        <div className={styles.heading}>
          <h1 id={TITLE_ID} className={styles.title}>
            {model.h1}
            <span className="sr-only">{model.h1Sport}</span>
          </h1>
          {(model.gamesCount !== null || model.current) && (
            <div className={styles.under}>
              {model.gamesCount !== null && <p className={styles.count}>{model.gamesCount}</p>}
              {model.current && <p className={styles.current}>{CURRENT_SEASON}</p>}
            </div>
          )}
        </div>
        {model.titles && (
          <CountBox className={styles.titles} count={model.titles.count} word={model.titles.word} />
        )}
      </div>
      {model.shelf.length > 0 && (
        <div className={styles.shelf}>
          <TitleShelf cards={model.shelf} />
        </div>
      )}
    </HeroBand>
  );
}
