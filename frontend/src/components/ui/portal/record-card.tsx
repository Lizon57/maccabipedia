import { Fragment, type ReactNode } from "react";
import { NameLink } from "@/components/ui/links/name-link";
import { ResultBar } from "@/components/ui/result-bar";
import type { CupName } from "@/lib/api/types";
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
  /** The titles of a competition (T134): the drawn cup beside the wins (the page has its
   * `CupDefs`), and the second places. */
  honours?: { cup: CupName | null; won: string | null; rest: string | null };
};

/** Draws a title's cup, in the card's class: the list that has titles gives it, so the lists with
 * none do not load the cups' styles (T134). */
type DrawCup = (kind: CupName, className: string | undefined) => ReactNode;

/** The cards of a list, in a grid. */
export function RecordCards({
  cards,
  idOf,
  drawCup,
}: {
  cards: readonly (RecordCardView & { id: number })[];
  idOf: (id: number) => string;
  drawCup?: DrawCup;
}) {
  return (
    <ul className={styles.cards}>
      {cards.map(({ id, ...card }) => (
        <RecordCard key={id} id={idOf(id)} card={card} drawCup={drawCup} />
      ))}
    </ul>
  );
}

/** A thing with games, in a list (T58): its name, where and when, how many games and how they went.
 * The whole card is the link, when it leads anywhere. `id` is where the focus goes after "עוד". */
function RecordCard({
  id,
  card,
  drawCup,
}: {
  id: string;
  card: RecordCardView;
  drawCup?: DrawCup;
}) {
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
      {card.honours !== undefined && <Honours {...card.honours} drawCup={drawCup} />}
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

function Honours({
  cup,
  won,
  rest,
  drawCup,
}: NonNullable<RecordCardView["honours"]> & { drawCup?: DrawCup }) {
  return (
    <p className={styles.honours}>
      {cup !== null && drawCup?.(cup, styles.cup)}
      {won !== null && <b className={styles.part}>{won}</b>}
      {won !== null && rest !== null && " · "}
      {rest !== null && <span className={styles.part}>{rest}</span>}
    </p>
  );
}
