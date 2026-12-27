"use client";

import { LeaderCard } from "@/components/ui/leaders/leader-card";
import { useVisitState } from "@/components/ui/use-visit-state";
import type { LeaderKindName } from "@/lib/api/types";
import { PLAYERS_KINDS_LABEL } from "@/lib/labels";
import type { PlayerLeaderCardModel } from "@/lib/players/leaders";
import styles from "./leaders-view.module.css";

/** One list of the all-time leaders with its own הכול / ליגה / גביע / בינלאומי, kept for the visit.
 * Without scripts the buttons are hidden and "הכול" shows. */
export function KindCard({ model }: { model: PlayerLeaderCardModel }) {
  const [chosen, choose] = useVisitState<LeaderKindName>(`leaders-kind|${model.id}`, "all");
  const shown = model.kinds.find((kind) => kind.kind === chosen) ?? model.kinds[0];
  if (shown === undefined) return null;
  return (
    <LeaderCard
      card={shown.card}
      kinds={
        <fieldset className={styles.kinds}>
          <legend className="sr-only">
            {PLAYERS_KINDS_LABEL}, {shown.card.title}
          </legend>
          {model.kinds.map((kind) => (
            <button
              key={kind.kind}
              type="button"
              className={styles.kind}
              aria-pressed={kind.kind === shown.kind}
              onClick={() => choose(kind.kind)}
            >
              {kind.label}
            </button>
          ))}
        </fieldset>
      }
    />
  );
}
