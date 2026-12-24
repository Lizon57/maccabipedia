import { FactsList } from "@/components/ui/facts-list";
import { HeroBand } from "@/components/ui/hero-band";
import { PlayerIcon } from "@/components/ui/player-icons";
import { DETAILS_TITLE } from "@/lib/labels";
import type { PlayerModel } from "@/lib/player/model";
import { CellText } from "./cell-text";
import { DetailsPanel } from "./details-panel";
import styles from "./player-hero.module.css";

export const PLAYER_TITLE_ID = "player-title";

/** The top of the player page: the navy band with the appearances box, the name (the `<h1>`), the
 * profile icons, the details panel (from 48rem; phones get it as a card under the band) and the
 * facts strip. */
export function PlayerHero({ model }: { model: PlayerModel }) {
  const { hero } = model;
  const strip = hero.strip.map((stat) => ({
    label: stat.label,
    value: stat.value === null ? null : <CellText cell={stat.value} />,
  }));
  return (
    <HeroBand
      sport={model.sport}
      labelledBy={PLAYER_TITLE_ID}
      crumbs={hero.crumbs}
      accent={hero.accent}
      accentTone="white"
      facts={<FactsList items={strip} tone="navy" columns={{ phone: 3, wide: 5 }} spread="phone" />}
    >
      <div className={styles.hero}>
        <div className={styles.row}>
          <p className={styles.box}>
            <span className={styles.number}>{hero.count}</span>{" "}
            <span className={styles.word}>{hero.word}</span>
          </p>
          <div className={styles.id}>
            <div className={styles.name}>
              <h1 id={PLAYER_TITLE_ID} className={styles.title}>
                {hero.name}
              </h1>
              {hero.icons.length > 0 && (
                <span className={styles.icons}>
                  {hero.icons.map((kind) => (
                    <PlayerIcon key={kind} kind={kind} />
                  ))}
                </span>
              )}
            </div>
            {hero.foreignName !== null && (
              <p className={styles.foreign}>
                <bdi>{hero.foreignName}</bdi>
              </p>
            )}
          </div>
          <section className={styles.panel} aria-label={DETAILS_TITLE}>
            <DetailsPanel model={model} tone="navy" />
          </section>
        </div>
      </div>
    </HeroBand>
  );
}
