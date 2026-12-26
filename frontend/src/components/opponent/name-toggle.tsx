"use client";

import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { NAMES_GROUP_LABEL } from "@/lib/labels";
import styles from "./name-toggle.module.css";
import { useOpponent } from "./opponent-scope";

/** For a club that played under several names: "כל השמות" first and chosen, then each name with
 * its number of games. One choice at a time; on phones the row scrolls sideways. It changes the
 * box, the facts and the tables, never the title or the country. Without scripts it is hidden. */
export function NameToggle() {
  const { model, view, chooseName } = useOpponent();
  if (!model.hasNames) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of toggle buttons; a fieldset brings borders and a legend to undo
    <div className={styles.group} role="group" aria-label={NAMES_GROUP_LABEL}>
      {model.views.map((each) => {
        const pressed = each.key === view.key;
        return (
          <button
            key={each.key}
            type="button"
            className={cx(styles.pill, pressed ? styles.pressed : "")}
            aria-pressed={pressed}
            onClick={() => chooseName(each.name)}
          >
            <bdi className={styles.label}>{each.label}</bdi>
            <span className={styles.count}>{formatNumber(each.count)}</span>
          </button>
        );
      })}
    </div>
  );
}
