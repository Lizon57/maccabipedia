"use client";

import { edgeLegend, GameCard } from "@/components/ui/game-card";
import { SectionCard } from "@/components/ui/section-card";
import { MEMORY_TITLE } from "@/lib/labels";
import { MEMORY_HEADING } from "@/lib/opponent/section-ids";
import styles from "./memory-games.module.css";
import { useOpponent } from "./opponent-scope";

/** "משחקים לזכור": the biggest win and loss, the first and the last meeting, as the regular game
 * cards. With 5 games or fewer in the chosen name there are none, and the section is left out. */
export function MemoryGames() {
  const { view } = useOpponent();
  if (view.memory === null || view.memory.length === 0) return null;
  return (
    <SectionCard
      id={MEMORY_HEADING}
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
