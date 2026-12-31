"use client";

import { edgeLegend, GameCard } from "@/components/ui/game-card";
import { SectionCard } from "@/components/ui/section-card";
import { MEMORY_TITLE } from "@/lib/labels";
import styles from "./memory-games.module.css";
import { useRecord } from "./record-scope";

/** "משחקים לזכור": the biggest win and loss, the first and the last meeting, as the regular game
 * cards. With 5 games or fewer there are none, and the section is left out. */
export function MemoryGames() {
  const { view, ids } = useRecord();
  if (view.memory === null || view.memory.length === 0) return null;
  return (
    <SectionCard
      id={ids.memory}
      title={MEMORY_TITLE}
      fold="phone"
      legend={edgeLegend(view.memory.map((item) => item.card))}
    >
      <ul className={styles.grid}>
        {view.memory.map((item) => (
          <li key={item.key} className={styles.item}>
            <h3 className={styles.title}>{item.title}</h3>
            <GameCard card={item.card} />
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
