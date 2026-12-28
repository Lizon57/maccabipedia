import { Cup } from "@/components/ui/cup";
import { LegendPanel, LegendTitle } from "@/components/ui/legend";
import { TITLED_NOTE, TITLED_TITLE } from "@/lib/labels";
import type { TitledModel } from "@/lib/titled-players";
import { TitledList } from "./titled-list";
import styles from "./titled-players.module.css";

/** "שיאני התארים" (T93): the player with the most titles on a stage, the next six under him, each
 * with his titles by the cup, and everyone at a press. The dark blue of the trophy cabinet, on the
 * players portal too (the owner's choice, D193). The page draws the `CupDefs` of `model.cups`. */
export function TitledPlayers({ model, level }: { model: TitledModel; level: 2 | 3 }) {
  const Heading = `h${level}` as const;
  const signs = model.cups.map(({ cup, name }) => ({
    key: cup,
    sign: <Cup kind={cup} className={styles["legend-cup"]} />,
    label: name,
  }));
  return (
    <section className={styles.block} aria-labelledby={model.id}>
      <div className={styles.bar}>
        <Heading id={model.id} className={styles.title}>
          <LegendTitle id={model.id} title={TITLED_TITLE} />
        </Heading>
        <span className={styles.count}>{model.countText}</span>
      </div>
      <LegendPanel id={model.id} title={TITLED_TITLE} groups={[{ key: "cups", entries: signs }]} />
      <TitledList key={model.id} model={model} />
      <p className={styles.note}>{TITLED_NOTE}</p>
    </section>
  );
}
