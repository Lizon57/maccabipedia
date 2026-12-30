"use client";

import { NameLink } from "@/components/ui/links/name-link";
import { FullListStatus, useFullList } from "@/components/ui/lists/full-list";
import { ShowAll } from "@/components/ui/lists/show-all";
import { ChevronIcon } from "@/components/ui/page-toc/icons";
import { ScrollRegion } from "@/components/ui/table/scroll-region";
import { getLeaderList } from "@/lib/api/browser";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { LEADERS_FAILED, LEADERS_LOADING } from "@/lib/labels";
import { FIRST_ROWS, fullRows, type LeaderCardModel, rowsOf } from "@/lib/leaders";
import styles from "./leader-card.module.css";

const readFull = async (address: string) => fullRows(await getLeaderList(address));

/** One list of the leaders: a navy head, 7 ranked rows and a foot. Open ("הצג הכל"), the rest scroll
 * inside the card, which keeps its size. A list the page sent only the first rows of is asked for
 * on the first opening, one request at a time; a failure keeps the rows there are. Open or not, and
 * the full list, are kept for the visit (Back). Without scripts the first rows show. */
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
  const shown = open ? rows : rows.slice(0, FIRST_ROWS);
  // There is more when rows are held back here, or the page was sent only the first of them.
  const more = rows.length > FIRST_ROWS || card.fullList !== null;

  const ranked = (
    <ol className={styles.rows} aria-labelledby={headingId}>
      {shown.map((row) => (
        <li key={row.key} className={cx(styles.row, row.first && styles.first)}>
          <span className={styles.place}>{row.place}</span>
          <span className={styles.name}>
            <NameLink href={row.href} cover>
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
      {open && more ? (
        <ScrollRegion scrollKey={list.boxKey} className={styles.box} label={card.title}>
          {ranked}
          <span className={styles.more} aria-hidden="true">
            <ChevronIcon />
          </span>
        </ScrollRegion>
      ) : (
        ranked
      )}
      {(more || card.partial !== null) && (
        <div className={styles.foot}>
          {card.partial !== null && <span className={styles.notes}>{card.partial}</span>}
          {card.fullList !== null && (
            <FullListStatus list={list} loading={LEADERS_LOADING} failed={LEADERS_FAILED} />
          )}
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
