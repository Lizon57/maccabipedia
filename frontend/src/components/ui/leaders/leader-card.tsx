"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { NameLink } from "@/components/ui/name-link";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { ShowAll } from "@/components/ui/show-all";
import { keepVisit, useVisitState } from "@/components/ui/use-visit-state";
import { getLeaderList } from "@/lib/api/browser";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { LEADERS_FAILED, LEADERS_LOADING, PLAYERS_NO_LEADERS, RETRY } from "@/lib/labels";
import { FIRST_ROWS, fullRows, type LeaderCardModel, rowsOf } from "@/lib/leaders";
import styles from "./leader-card.module.css";

type Full = ReturnType<typeof fullRows>;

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
  const { bfcacheId } = useRouter();
  const [open, setOpen] = useVisitState<boolean>(`leaders-open|${card.id}`, false);
  const [full, setFull] = useVisitState<Full | null>(`leaders-full|${card.id}`, null);
  const [load, setLoad] = useState<"idle" | "loading" | "failed">("idle");
  const asking = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const address = card.fullList;

  const ask = useCallback(async () => {
    if (address === null || asking.current) return;
    asking.current = true;
    setLoad("loading");
    try {
      setFull(fullRows(await getLeaderList(address)));
      setLoad("idle");
    } catch {
      setLoad("failed"); // no network, too slow, or the API's error: it logs its own
    } finally {
      asking.current = false;
    }
  }, [address, setFull]);

  // On the press that opens the card, and on a page drawn with it open and no list kept.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per opening, never after a failure
  useEffect(() => {
    if (open && full === null) void ask();
  }, [open]);

  const rows = rowsOf(full ?? card);
  const shown = open ? rows : rows.slice(0, FIRST_ROWS);
  // There is more when rows are held back here, or the page was sent only the first of them.
  const more = rows.length > FIRST_ROWS || card.fullList !== null;
  const boxKey = `leaders-box|${card.id}`;

  function onToggle() {
    if (open) keepVisit(bfcacheId, boxKey, null); // the next opening starts at the top
    setOpen(!open);
  }

  function retry() {
    toggle.current?.focus(); // this button goes away
    void ask();
  }

  const list = (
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
        <ScrollRegion scrollKey={boxKey} className={styles.box} label={card.title}>
          {list}
        </ScrollRegion>
      ) : (
        list
      )}
      {(more || card.partial !== null) && (
        <div className={styles.foot}>
          {card.partial !== null && <span className={styles.notes}>{card.partial}</span>}
          {address !== null && (
            // Always there on such a card, so a screen reader hears what appears in it.
            <span role="status" className={styles.status}>
              {open && full === null && load === "loading" && LEADERS_LOADING}
              {open && full === null && load === "failed" && (
                <>
                  {LEADERS_FAILED}
                  <button type="button" className={styles.retry} onClick={retry}>
                    {RETRY}
                  </button>
                </>
              )}
            </span>
          )}
          {more && (
            <span className={styles.actions}>
              <ShowAll ref={toggle} open={open} onToggle={onToggle} name={card.title} />
            </span>
          )}
        </div>
      )}
    </>
  );
}
