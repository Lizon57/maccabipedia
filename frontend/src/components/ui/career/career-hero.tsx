import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { HeroBand } from "@/components/ui/hero-band";
import { PlayerIcon } from "@/components/ui/player-icons";
import type { CareerModel } from "@/lib/career/model";
import { DETAILS_TITLE } from "@/lib/labels";
import type { PlayerPhoto } from "@/lib/player/photo";
import styles from "./career-hero.module.css";
import { CellText } from "./cell-text";
import { DetailsPanel } from "./details-panel";
import { PhotoCard } from "./photo-card";

/** The top of a career's page: the navy band with the photo card or, with no photo, the games
 * box, the name (the `<h1>`), the profile icons, the details panel (from 48rem; phones get it as a
 * card under the band) and the facts strip. */
export function CareerHero({
  model,
  photo,
  titleId,
}: {
  model: CareerModel;
  photo: PlayerPhoto | null;
  titleId: string;
}) {
  const { hero } = model;
  const strip = hero.strip.map((stat) => ({
    label: stat.label,
    value: stat.value === null ? null : <CellText cell={stat.value} href={stat.href} />,
  }));
  return (
    <HeroBand
      sport={model.sport}
      labelledBy={titleId}
      crumbs={hero.crumbs}
      accent={hero.accent}
      accentTone="white"
      facts={<FactsList items={strip} tone="navy" columns={{ phone: 3, wide: 5 }} spread="phone" />}
    >
      <div className={styles.hero}>
        <div className={styles.row}>
          {photo === null ? (
            <CountBox className={styles.box} count={hero.count} word={hero.word} />
          ) : (
            <PhotoCard photo={photo} count={hero.count} word={hero.word} />
          )}
          <div className={styles.id}>
            <div className={styles.name}>
              <h1 id={titleId} className={styles.title}>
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
