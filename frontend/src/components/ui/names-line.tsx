import { Fragment, type ReactNode } from "react";
import { NameLink } from "./name-link";
import styles from "./names-line.module.css";

export type NamesLineItem = {
  name: ReactNode;
  href: string | null;
  /** A shirt number before the name. */
  number?: number | null;
  /** What is told of him after the name: "(שוער)". */
  after?: string | null;
};

/**
 * A line of names after a few words: "על הספסל: ישראלי, כהן (שוער)". It reads as a line but is a
 * list, every name and every note a box of its own: in a sentence a link must differ from the words
 * around it by more than colour (WCAG 1.4.1), and our names do so only under the mouse.
 */
export function NamesLine({ label, items }: { label: string; items: NamesLineItem[] }) {
  return (
    <div className={styles.line}>
      <span>{label}:</span>{" "}
      <ul className={styles.items}>
        {items.map((item, index) => {
          // The comma stays with the last word of its item, so it never starts a line.
          const comma = index < items.length - 1 && ",";
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the same name can repeat; the list never reorders
            <Fragment key={index}>
              {index > 0 && " "}
              <li className={styles.item}>
                {item.number != null && (
                  <>
                    <strong className={styles.number}>{item.number}</strong>{" "}
                  </>
                )}
                <span>
                  <NameLink href={item.href}>{item.name}</NameLink>
                  {!item.after && comma}
                </span>
                {item.after && (
                  <>
                    {" "}
                    <span>
                      {item.after}
                      {comma}
                    </span>
                  </>
                )}
              </li>
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}
