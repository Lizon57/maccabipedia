import { cx } from "@/lib/cx";
import styles from "./toggle-row.module.css";

export type Toggle = {
  key: string;
  label: string;
  /** Said after the label, smaller. */
  count?: string;
};

/** A row of pill buttons, one of them chosen: a club's names under the hero (T19), all seasons or
 * the won ones over a competition's season table (T134). On phones the row scrolls sideways.
 * Without scripts it is hidden. `ground`: what it stands on. */
export function ToggleRow({
  label,
  items,
  chosen,
  onChoose,
  ground = "navy",
}: {
  /** The group's name, for screen readers. */
  label: string;
  items: readonly Toggle[];
  chosen: string;
  onChoose: (key: string) => void;
  ground?: "navy" | "light";
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of toggle buttons; a fieldset brings borders and a legend to undo
    <div className={cx(styles.group, styles[ground])} role="group" aria-label={label}>
      {items.map((item) => {
        const pressed = item.key === chosen;
        return (
          <button
            key={item.key}
            type="button"
            className={cx(styles.pill, pressed ? styles.pressed : "")}
            aria-pressed={pressed}
            onClick={() => onChoose(item.key)}
          >
            <bdi className={styles.label}>{item.label}</bdi>
            {item.count !== undefined && <span className={styles.count}>{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
