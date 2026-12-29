import { Fragment } from "react";
import { NameLink } from "@/components/ui/links/name-link";
import { ResultBar } from "@/components/ui/result-bar";
import type { ResultPart } from "@/lib/result-parts";
import type { Years } from "@/lib/years";
import styles from "./record-card.module.css";

export type RecordCardView = {
  name: string;
  href: string | null;
  /** Before the years: the country, the city. */
  place: string | null;
  /** A second line under the years. */
  details: string | null;
  years: Years;
  games: string;
  gamesWord: string;
  parts: readonly ResultPart[];
  unknown: number;
  record: readonly string[];
};

/** A thing with games, in a list (T58): its name, where and when, how many games and how they went.
 * The whole card is the link, when it leads anywhere. `id` is where the focus goes after "עוד". */
export function RecordCard({ id, card }: { id: string; card: RecordCardView }) {
  return (
    <li className={styles.card}>
      <h3 id={id} tabIndex={-1} className={styles.name}>
        <NameLink href={card.href} cover>
          {card.name}
        </NameLink>
      </h3>
      <p className={styles.about}>
        {card.place !== null && `${card.place} · `}
        <bdi dir={card.years.ltr ? "ltr" : "rtl"}>{card.years.text}</bdi>
        {card.details !== null && (
          <>
            <br />
            {card.details}
          </>
        )}
      </p>
      <p className={styles.games}>
        <b>{card.games}</b> <small>{card.gamesWord}</small>
      </p>
      <div className={styles.bar}>
        <ResultBar parts={card.parts} unknown={card.unknown} />
      </div>
      <p className={styles.record}>
        {card.record.map((part, at) => (
          <Fragment key={part}>
            {at > 0 && " · "}
            <span className={styles.part}>{part}</span>
          </Fragment>
        ))}
      </p>
    </li>
  );
}
