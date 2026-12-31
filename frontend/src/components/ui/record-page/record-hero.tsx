import { Fragment, type ReactNode } from "react";
import { HeroBand } from "@/components/ui/hero-band";
import type { Sport } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { nameParts } from "@/lib/name-parts";
import styles from "./record-hero.module.css";

function Pin() {
  return (
    <svg
      className={styles.pin}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

/** The top of a page of one thing's games: the navy band with the yellow box, the name (the
 * `<h1>`), a line under it (where it is, or a competition's seasons) and the facts strip. */
export function RecordHero({
  sport,
  titleId,
  crumbs,
  box,
  name,
  where,
  pin = true,
  facts,
  children,
}: {
  sport: Sport;
  titleId: string;
  crumbs: CrumbItem[];
  /** The yellow box of the games. */
  box: ReactNode;
  name: string;
  /** The place line's parts; none: no line. */
  where: readonly string[];
  /** The pin before the line: it says where. */
  pin?: boolean;
  facts: ReactNode;
  /** Under the name's row. */
  children?: ReactNode;
}) {
  return (
    <HeroBand sport={sport} labelledBy={titleId} crumbs={crumbs} accent={null} facts={facts}>
      <div className={styles.row}>
        <div className={styles.box}>{box}</div>
        <div className={styles.id}>
          <h1 id={titleId} className={styles.title}>
            {nameParts(name).map((part, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: parts are a fixed split of one name
              <Fragment key={i}>
                {i > 0 && <wbr />}
                {part}
              </Fragment>
            ))}
          </h1>
          {where.length > 0 && (
            <p className={styles.where}>
              {pin && <Pin />}
              <span>
                {where.map((part, i) => (
                  <Fragment key={part}>
                    {i > 0 && " "}
                    <span className={styles.part}>
                      {part}
                      {i < where.length - 1 && " ·"}
                    </span>
                  </Fragment>
                ))}
              </span>
            </p>
          )}
        </div>
      </div>
      {children}
    </HeroBand>
  );
}
