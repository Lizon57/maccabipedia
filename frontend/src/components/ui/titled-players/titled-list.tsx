"use client";

import { Cup } from "@/components/ui/cup";
import { NameLink } from "@/components/ui/links/name-link";
import { FullListStatus, useFullList } from "@/components/ui/lists/full-list";
import { ListBox, ListHold } from "@/components/ui/lists/list-box";
import { ShowAll } from "@/components/ui/lists/show-all";
import { PIECE, useDrawnRows } from "@/components/ui/lists/use-drawn-rows";
import { useShowAll } from "@/components/ui/lists/use-show-all";
import { getTitledPlayers } from "@/lib/api/browser";
import { cx } from "@/lib/cx";
import { LEADERS_FAILED, LEADERS_LOADING, TITLED_TITLE } from "@/lib/labels";
import { type TitledModel, type TitledRow, titledRows } from "@/lib/titled-players";
import styles from "./titled-players.module.css";

const readFull = async (address: string) => titledRows(await getTitledPlayers(address));

function Who({ row }: { row: TitledRow }) {
  return (
    <span className={styles.who}>
      <span className={styles.name}>
        <NameLink href={row.href}>{row.name}</NameLink>
      </span>
      <span className={styles.years} dir={row.years.ltr ? "ltr" : undefined}>
        {row.years.text}
      </span>
    </span>
  );
}

function Total({ row }: { row: TitledRow }) {
  return (
    <span className={styles.total}>
      {row.titles}
      <span className="sr-only"> {row.word}</span>
    </span>
  );
}

/** The leader and the ranked rows. "הצג הכל" is one way (owner): everyone scrolls in the room the
 * closed rows and the button had, under the leader, who stays; drawn in pieces (`useDrawnRows`). */
export function TitledList({ model }: { model: TitledModel }) {
  const list = useFullList(model.listKey, model.fullList, readFull);
  const { open } = list;
  const [leader, ...others] = list.full ?? model.rows;
  const closed = model.rows.length - 1;
  const shown = open ? others : others.slice(0, closed);
  const { drawn, onNearEnd } = useDrawnRows(model.listKey, shown);
  const press = useShowAll(model.listKey, list);
  const pieces = open && others.length > PIECE;
  if (leader === undefined) return null;
  const rows = (
    <ol className={styles.rows} start={2} aria-labelledby={model.id}>
      {drawn.map((row, index) => (
        <li
          key={row.id}
          className={styles.row}
          aria-setsize={pieces ? others.length : undefined}
          aria-posinset={pieces ? index + 1 : undefined}
        >
          <Total row={row} />
          <Who row={row} />
          <span className={styles.cups}>
            {row.cups.map(({ cup, name, count }) => (
              <span key={cup} className={styles.cup}>
                <Cup kind={cup} />
                {count}
                <span className="sr-only"> {name}</span>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <div className={styles.stage}>
        <Total row={leader} />
        <Who row={leader} />
        <span className={styles.won}>
          {leader.cups.map(({ cup, name, count }) => (
            <span key={cup} className={styles.kind}>
              <Cup kind={cup} />
              <span>
                <b>{count}</b> {name}
              </span>
            </span>
          ))}
        </span>
      </div>
      <ListHold ref={press.block} height={press.height}>
        {shown.length > 0 && (
          <div className={styles.ranks}>
            {open ? (
              <ListBox scrollKey={list.boxKey} label={TITLED_TITLE} onNearEnd={onNearEnd}>
                {rows}
              </ListBox>
            ) : (
              rows
            )}
          </div>
        )}
        {model.fullList !== null && (
          <div className={cx(styles.foot, (!open || list.waiting) && styles.words)}>
            <FullListStatus list={press.status} loading={LEADERS_LOADING} failed={LEADERS_FAILED} />
            {!open && <ShowAll open={false} onToggle={press.showAll} name={TITLED_TITLE} />}
          </div>
        )}
      </ListHold>
    </>
  );
}
