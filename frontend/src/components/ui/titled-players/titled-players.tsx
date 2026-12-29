import { cupLegend } from "@/components/ui/cup-legend";
import { SectionCard } from "@/components/ui/section-card";
import { TITLED_TITLE } from "@/lib/labels";
import type { TitledModel } from "@/lib/titled-players";
import { TitledList } from "./titled-list";
import styles from "./titled-players.module.css";

/** "שיאני התארים" (T93): the player with the most titles on a stage, the next few under him, each
 * with his titles by the cup, and everyone at a press. The same section in the trophy cabinet and on
 * the players portal (T112). The page draws the `CupDefs` of `model.cups`. */
export function TitledPlayers({ model, level }: { model: TitledModel; level: 2 | 3 }) {
  return (
    <div className={styles.block}>
      <SectionCard
        id={model.id}
        title={TITLED_TITLE}
        level={level}
        note={model.countText}
        legend={[cupLegend(model.cups)]}
        card="flush"
      >
        <TitledList key={model.id} model={model} />
      </SectionCard>
    </div>
  );
}
