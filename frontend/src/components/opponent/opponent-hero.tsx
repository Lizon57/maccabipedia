import { Fragment } from "react";
import { HeroBand } from "@/components/ui/hero-band";
import { nameParts } from "@/lib/name-parts";
import type { OpponentModel } from "@/lib/opponent/model";
import { LiveCountBox, LiveFacts } from "./hero-live";
import { NameToggle } from "./name-toggle";
import styles from "./opponent-hero.module.css";

export const OPPONENT_TITLE_ID = "opponent-title";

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

/** The top of the opponent page: the navy band with the games box, the club's name (the `<h1>`, the
 * whole club's under every name) and country, the name toggle of a club with several names, and
 * the facts strip. The box, the toggle and the strip follow the chosen name (`OpponentScope`). */
export function OpponentHero({ model }: { model: OpponentModel }) {
  return (
    <HeroBand
      sport={model.sport}
      labelledBy={OPPONENT_TITLE_ID}
      crumbs={model.breadcrumb}
      accent={null}
      facts={<LiveFacts />}
    >
      <div className={styles.row}>
        <LiveCountBox className={styles.box} />
        <div className={styles.id}>
          <h1 id={OPPONENT_TITLE_ID} className={styles.title}>
            {nameParts(model.h1).map((part, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: parts are a fixed split of one name
              <Fragment key={i}>
                {i > 0 && <wbr />}
                {part}
              </Fragment>
            ))}
          </h1>
          {model.country !== null && (
            <p className={styles.where}>
              <Pin />
              <span>{model.country}</span>
            </p>
          )}
        </div>
      </div>
      <NameToggle />
    </HeroBand>
  );
}
