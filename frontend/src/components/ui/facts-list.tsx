import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./facts-list.module.css";

export type FactItem = { label: string; value: ReactNode | null };

type Props = {
  items: readonly FactItem[];
  /** "navy" for a dark band, "light" for the page background. */
  tone: "navy" | "light";
  /** The most grid columns: below 48rem (phone) and from 48rem (wide). Four facts in three equal
   * phone columns go two and two, never three and one; the odd one of two columns has the row. */
  columns: { phone: number; wide: number };
  /** Columns as wide as their content, spread over the row, instead of equal ones: "phone" below
   * 48rem, "wide" from 48rem. A long value then takes the room a short one leaves. */
  spread?: "phone" | "wide";
  /** A smaller gap between the groups (a card on a phone). */
  tight?: boolean;
};

/** A definition list of label and value groups in a CSS grid. A fact with a null value is not known
 * and is left out; the others share the room. */
export function FactsList({ items, tone, columns, spread, tight }: Props) {
  const known = items.filter((item) => item.value !== null);
  if (known.length === 0) return null;
  const twoAndTwo = known.length === 4 && columns.phone === 3 && spread !== "phone";
  const style = {
    "--facts-cols-phone": twoAndTwo ? 2 : Math.min(columns.phone, known.length),
    "--facts-cols-wide": Math.min(columns.wide, known.length),
  } as CSSProperties;
  return (
    <dl
      className={cx(
        styles.list,
        tone === "navy" ? styles.navy : styles.light,
        spread === "phone" ? styles["spread-phone"] : "",
        spread === "wide" ? styles["spread-wide"] : "",
        tight ? styles.tight : "",
        columns.phone === 2 && known.length > 2 && known.length % 2 === 1 ? styles["last-row"] : "",
      )}
      style={style}
    >
      {known.map((item) => (
        <div key={item.label} className={styles.fact}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.value}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
