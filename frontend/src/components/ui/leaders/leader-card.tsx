"use client";

import type { ReactNode } from "react";
import { FullListStatus, useFullList } from "@/components/ui/full-list";
import { NameLink } from "@/components/ui/name-link";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { ShowAll } from "@/components/ui/show-all";
import { getLeaderList } from "@/lib/api/browser";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { PLAYERS_NO_LEADERS } from "@/lib/labels";
import { FIRST_ROWS, fullRows, type LeaderCardModel, rowsOf } from "@/lib/leaders";
import styles from "./leader-card.module.css";

const readFull = async (address: string) => fullRows(await getLeaderList(address));

/** One list of the leaders: a navy head, 7 ranked rows and a foot. Open ("הצג הכל"), the rest scroll
 * inside the card, which keeps its size. A list the page sent only the first rows of is asked for
 * on the first opening, one request at a time; a failure keeps the rows there are. Open or not, and
 * the full list, are kept for the visit (Back). Without scripts the first rows show. `kinds` is a
 * row of its own under the head (the players portal's kinds of competition, T44): another card
 * handed in stands in the same place, so those buttons keep the focus. */
export function LeaderCard({ card, kinds }: { card: LeaderCardModel; kinds?: ReactNode }) {
  const headingId = `${card.id}-title`;
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h3 id={headingId} className={styles.title}>
          {card.title}
        </h3>
        <span className={styles.count}>{card.countText}</span>
      </div>
      {kinds}
      <Rows key={card.id} card={card} headingId={headingId} />
    </div>
  );
}

function Rows({ card, headingId }: { card: LeaderCardModel; headingId: string }) {
  const list = useFullList(card.id, card.fullList, readFull);
  const { open, full } = list;
  const rows = rowsOf(full ?? card);
  const shown = open ? rows : rows.slice(0, FIRST_ROWS);
  // There is more when rows are held back here, or the page was sent only the first of them.
  const more = rows.length > FIRST_ROWS || card.fullList !== null;

  const ranked = (
    <ol className={styles.rows} aria-labelledby={headingId}>
      {shown.map((row, index) => (
        <li key={row.key} className={cx(styles.row, row.first && styles.first)}>
          <span className={styles.place}>{row.place}</span>
          <span className={styles.name}>
            <NameLink href={row.href} prefetch={index < FIRST_ROWS ? undefined : false}>
              {row.name}
            </NameLink>
          </span>
          <span className={styles.value} data-partial={row.partial}>
            {formatNumber(row.value)}
            {row.partial && "*"}
          </span>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      {rows.length === 0 ? (
        <p className={styles.empty}>{PLAYERS_NO_LEADERS}</p>
      ) : open && more ? (
        <ScrollRegion scrollKey={list.boxKey} className={styles.box} label={card.title}>
          {ranked}
        </ScrollRegion>
      ) : (
        ranked
      )}
      {(more || card.partial !== null) && (
        <div className={styles.foot}>
          {card.partial !== null && <span className={styles.notes}>{card.partial}</span>}
          {card.fullList !== null && <FullListStatus list={list} />}
          {more && (
            <span className={styles.actions}>
              <ShowAll ref={list.toggle} open={open} onToggle={list.onToggle} name={card.title} />
            </span>
          )}
        </div>
      )}
    </>
  );
}
