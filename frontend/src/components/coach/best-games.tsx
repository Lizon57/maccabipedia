import { CellText } from "@/components/ui/career/cell-text";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { SectionCard } from "@/components/ui/section-card";
import type { BestGameItem, BestGamesModel } from "@/lib/coach/best-games";
import styles from "./best-games.module.css";

export const BEST_GAMES_HEADING = "best-games-heading";

function Item({ item }: { item: BestGameItem }) {
  return (
    <li>
      <MaybeLink href={item.href} className={styles.link}>
        <span className={styles.label}>{item.label}</span>
        <span className={styles.value}>
          <CellText cell={{ text: item.value, star: item.star }} />
        </span>
        <span>{item.opponent}</span>
        <span className={styles.date}>{item.date}</span>
      </MaybeLink>
    </li>
  );
}

/** "משחקי שיא": the game with the most of each stat, each one link. */
export function BestGames({ model }: { model: BestGamesModel }) {
  return (
    <SectionCard id={BEST_GAMES_HEADING} title={model.title}>
      <ul className={styles.items}>
        {model.items.map((item) => (
          <Item key={item.key} item={item} />
        ))}
      </ul>
      {model.note !== null && <p className={styles.note}>{model.note}</p>}
    </SectionCard>
  );
}
