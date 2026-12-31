import { Fragment } from "react";
import { Cup } from "@/components/ui/cup";
import { LatePhoto } from "@/components/ui/late-photo";
import { NameLink } from "@/components/ui/links/name-link";
import { ResultBar } from "@/components/ui/result-bar";
import type { SeasonCardModel } from "@/lib/seasons/model";
import styles from "./season-card.module.css";

/** The card's width, a little under the real one on a phone (171px of 390): so one with three pixels
 * to a point takes the 480 in every browser, not the 800 for the sake of 33 pixels (T143). */
const PHOTO_SIZES = "(min-width: 48rem) 270px, 160px";

/** A season in the album (T09): its squad photo, or its years on the club's stripes, the cups it won
 * and how it went. The whole card is the season's link. */
export function SeasonCard({ card }: { card: SeasonCardModel }) {
  return (
    <li className={styles.card}>
      <div className={styles.picture}>
        {card.photo !== null ? (
          <LatePhoto className={styles.photo} sizes={PHOTO_SIZES} {...card.photo} />
        ) : (
          <span className={styles.stripes} aria-hidden="true">
            {card.short}
          </span>
        )}
        {card.cups.length > 0 && (
          <span className={styles.cups} aria-hidden="true">
            {card.cups.map(({ name, cup }) => (
              <Cup key={name} kind={cup} />
            ))}
          </span>
        )}
      </div>
      <div className={styles.about}>
        <h3 className={styles.name}>
          <NameLink href={card.href} cover>
            <span className="sr-only">עונת </span>
            {card.label}
          </NameLink>
        </h3>
        {card.cups.length > 0 && (
          <p className="sr-only">זכתה: {card.cups.map(({ name }) => name).join(", ")}</p>
        )}
        {(card.parts.length > 0 || card.unknown > 0) && (
          <ResultBar parts={card.parts} unknown={card.unknown} />
        )}
        <p className={styles.fact}>
          {card.record.map((part, at) => (
            <Fragment key={part}>
              {at > 0 && " · "}
              <span className={styles.part}>{part}</span>
            </Fragment>
          ))}
        </p>
        {card.place !== null && <p className={styles.fact}>{card.place}</p>}
      </div>
    </li>
  );
}
