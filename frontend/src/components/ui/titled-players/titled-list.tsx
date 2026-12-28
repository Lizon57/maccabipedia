"use client";

import { Cup } from "@/components/ui/cup";
import { FullListStatus, useFullList } from "@/components/ui/full-list";
import { NameLink } from "@/components/ui/name-link";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { ShowAll } from "@/components/ui/show-all";
import { getTitledPlayers } from "@/lib/api/browser";
import { TITLED_TITLE } from "@/lib/labels";
import { type TitledModel, type TitledRow, titledRows } from "@/lib/titled-players";
import styles from "./titled-players.module.css";

const readFull = async (address: string) => titledRows(await getTitledPlayers(address));

function Who({ row, prefetch }: { row: TitledRow; prefetch?: false }) {
  return (
    <span className={styles.who}>
      <span className={styles.name}>
        <NameLink href={row.href} prefetch={prefetch}>
          {row.name}
        </NameLink>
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

/** The leader and the ranked rows. Open ("הצג הכל"), everyone scrolls in the room the closed rows had,
 * under the leader, who stays. */
export function TitledList({ model }: { model: TitledModel }) {
  const list = useFullList(model.id, model.fullList, readFull);
  const { open } = list;
  const [leader, ...others] = list.full ?? model.rows;
  const closed = model.rows.length - 1;
  const shown = open ? others : others.slice(0, closed);
  if (leader === undefined) return null;
  const rows = (
    <ol className={styles.rows} start={2} aria-labelledby={model.id}>
      {shown.map((row, index) => (
        <li key={row.id} className={styles.row}>
          <Total row={row} />
          <Who row={row} prefetch={index < closed ? undefined : false} />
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
      {shown.length > 0 && (
        <div
          className={styles.ranks}
          style={
            { "--closed": closed, "--closed-pairs": Math.ceil(closed / 2) } as React.CSSProperties
          }
        >
          {open ? (
            <ScrollRegion scrollKey={list.boxKey} className={styles.box} label={TITLED_TITLE}>
              {rows}
            </ScrollRegion>
          ) : (
            rows
          )}
        </div>
      )}
      {model.fullList !== null && (
        <div className={styles.foot}>
          <FullListStatus list={list} />
          <ShowAll ref={list.toggle} open={open} onToggle={list.onToggle} name={TITLED_TITLE} />
        </div>
      )}
    </>
  );
}
