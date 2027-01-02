"use client";

import { NameLink } from "@/components/ui/links/name-link";
import { FullListStatus, useFullList } from "@/components/ui/lists/full-list";
import { ListBox, ListHold } from "@/components/ui/lists/list-box";
import { ShowAll } from "@/components/ui/lists/show-all";
import { PIECE, useDrawnRows } from "@/components/ui/lists/use-drawn-rows";
import { useShowAll } from "@/components/ui/lists/use-show-all";
import { getLeaderList } from "@/lib/api/browser";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { LEADERS_FAILED, LEADERS_LOADING } from "@/lib/labels";
import { FIRST_ROWS, fullRows, type LeaderCardModel, rowsOf } from "@/lib/leaders";
import styles from "./leader-card.module.css";

const readFull = async (address: string) => fullRows(await getLeaderList(address));

/** One list of the leaders: a navy head, 7 ranked rows and a foot. "הצג הכל" is one way (owner):
 * the rest scroll inside the card, which keeps its size, drawn in pieces (`useDrawnRows`). A list
 * the page sent only the first rows of is asked for on the press, one request at a time; a failure
 * keeps the rows there are. Open or not, and the full list, are kept for the visit (Back). Without
 * scripts the first rows show. */
export function LeaderCard({ card }: { card: LeaderCardModel }) {
  const headingId = `${card.id}-title`;
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h3 id={headingId} className={styles.title}>
          {card.title}
        </h3>
        <span className={styles.count}>{card.countText}</span>
      </div>
      <Rows card={card} headingId={headingId} />
    </div>
  );
}

function Rows({ card, headingId }: { card: LeaderCardModel; headingId: string }) {
  const list = useFullList(card.id, card.fullList, readFull);
  const { open, full } = list;
  const rows = rowsOf(full ?? card);
  const { drawn, onNearEnd } = useDrawnRows(card.id, open ? rows : rows.slice(0, FIRST_ROWS));
  const press = useShowAll(card.id, list);
  const pieces = open && rows.length > PIECE;
  // There is more when rows are held back here, or the page was sent only the first of them.
  const more = rows.length > FIRST_ROWS || card.fullList !== null;

  const ranked = (
    <ol className={styles.rows} aria-labelledby={headingId}>
      {drawn.map((row, index) => (
        <li
          key={row.key}
          className={cx(styles.row, row.first && styles.first)}
          aria-setsize={pieces ? rows.length : undefined}
          aria-posinset={pieces ? index + 1 : undefined}
        >
          <span className={styles.place}>{row.place}</span>
          <span className={styles.name}>
            <NameLink href={row.href} cover>
              {row.name}
            </NameLink>
          </span>
          <span className={styles.value} data-partial={row.partial}>
            {card.decimals === undefined
              ? formatNumber(row.value)
              : row.value.toFixed(card.decimals)}
            {row.partial && "*"}
          </span>
        </li>
      ))}
    </ol>
  );

  if (rows.length === 0 && card.empty !== undefined) {
    return <p className={styles.empty}>{card.empty}</p>;
  }

  return (
    <ListHold ref={press.block} height={press.height}>
      {open && more ? (
        <ListBox scrollKey={list.boxKey} label={card.title} onNearEnd={onNearEnd}>
          {ranked}
        </ListBox>
      ) : (
        ranked
      )}
      {(more || card.partial !== null) && (
        <div className={styles.foot}>
          {card.partial !== null && <span className={styles.notes}>{card.partial}</span>}
          {card.fullList !== null && (
            <FullListStatus list={press.status} loading={LEADERS_LOADING} failed={LEADERS_FAILED} />
          )}
          {more && !open && (
            <span className={styles.actions}>
              <ShowAll open={false} onToggle={press.showAll} name={card.title} />
            </span>
          )}
        </div>
      )}
    </ListHold>
  );
}
