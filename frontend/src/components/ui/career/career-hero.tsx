import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { PlayerIcon } from "@/components/ui/player-icons";
import type { CareerModel } from "@/lib/career/model";
import type { PlayerPhoto } from "@/lib/player/photo";
import { CellText } from "./cell-text";
import { DetailsPanel } from "./details-panel";
import { PhotoCard } from "./photo-card";
import { ProfileHero } from "./profile-hero";
import styles from "./profile-hero.module.css";

/** The top of a career's page (`ProfileHero`): the photo card or, with no photo, the games box,
 * the name, the profile icons, the foreign name, the details panel and the facts strip. */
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
    <ProfileHero
      sport={model.sport}
      titleId={titleId}
      crumbs={hero.crumbs}
      accent={hero.accent}
      facts={<FactsList items={strip} tone="navy" columns={{ phone: 3, wide: 5 }} spread="phone" />}
      card={
        photo === null ? (
          <CountBox className={styles.box} count={hero.count} word={hero.word} />
        ) : (
          <PhotoCard photo={photo} count={hero.count} word={hero.word} />
        )
      }
      name={hero.name}
      icons={
        hero.icons.length > 0
          ? hero.icons.map((kind) => <PlayerIcon key={kind} kind={kind} />)
          : null
      }
      sub={hero.foreignName !== null ? <bdi>{hero.foreignName}</bdi> : null}
      panel={<DetailsPanel model={model} tone="navy" />}
    />
  );
}
