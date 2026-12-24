import type { CSSProperties, ReactNode } from "react";
import styles from "./facts-list.module.css";
import { ValueOrUnknown } from "./value-or-unknown";

export type FactItem = { label: string; value: ReactNode | null };

type Props = {
  items: readonly FactItem[];
  /** "navy" for a dark band, "light" for the page background. */
  tone: "navy" | "light";
  /** Grid columns: below 48rem (phone) and from 48rem (wide). */
  columns: { phone: number; wide: number };
  /** Columns as wide as their content, spread over the row, instead of equal ones: "phone" below
   * 48rem, "wide" from 48rem. A long value then takes the room a short one leaves. */
  spread?: "phone" | "wide";
  /** A smaller gap between the groups (a card on a phone). */
  tight?: boolean;
};

/** A definition list of label and value groups in a CSS grid. A null value shows "לא ידוע". */
export function FactsList({ items, tone, columns, spread, tight }: Props) {
  const style = {
    "--facts-cols-phone": columns.phone,
    "--facts-cols-wide": columns.wide,
  } as CSSProperties;
  return (
    <dl
      className={[
        styles.list,
        tone === "navy" ? styles.navy : styles.light,
        spread === "phone" ? styles["spread-phone"] : "",
        spread === "wide" ? styles["spread-wide"] : "",
        tight ? styles.tight : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      {items.map((item) => (
        <div key={item.label} className={styles.fact}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.value}>
            <ValueOrUnknown value={item.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
