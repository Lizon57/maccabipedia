import { FactsList } from "@/components/ui/facts-list";
import type { PlayerModel } from "@/lib/player/model";
import styles from "./details-panel.module.css";

/** The details (position, birth, height, ...) and the periods at Maccabi. Shown twice: in the hero
 * from 48rem (`navy`) and as a white card under it on phones (`light`); CSS shows one. */
export function DetailsPanel({
  model,
  tone,
}: {
  model: Pick<PlayerModel, "details" | "periods">;
  tone: "navy" | "light";
}) {
  const { periods } = model;
  return (
    <div className={tone === "navy" ? styles.navy : styles.light}>
      {model.details.length > 0 && (
        <FactsList
          items={model.details.map((d) => ({ label: d.label, value: d.value }))}
          tone={tone}
          columns={{ phone: 2, wide: 3 }}
          spread={tone === "navy" ? "wide" : undefined}
          tight={tone === "light"}
        />
      )}
      <div className={styles.periods}>
        <span className={styles.label}>{periods.label}</span>
        <ul className={styles.list}>
          {periods.items.map((item) => (
            <li key={item.text} className={periods.several ? styles.pill : styles.span}>
              {item.ltr ? <bdi dir="ltr">{item.text}</bdi> : item.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
