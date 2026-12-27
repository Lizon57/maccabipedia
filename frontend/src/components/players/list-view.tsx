import Link from "next/link";
import { MoreLink } from "@/components/ui/more-link";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import type { PlayerRow } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import {
  morePlayersText,
  PLAYERS_HEAD,
  PLAYERS_LIST_NOTE,
  PLAYERS_NONE_TEXT,
  PLAYERS_NONE_TITLE,
  PLAYERS_TAB_LABEL,
  playersCountText,
  playersFoundText,
  shownOfText,
} from "@/lib/labels";
import { isListFiltered, type PlayersFilters, SHOWN_STEP } from "@/lib/players/address";
import { decadeOptions, listView, scoredUnit } from "@/lib/players/select";
import { paths } from "@/lib/routes";
import { FilterBox } from "./filter-box";
import styles from "./list-view.module.css";
import { PlayersWait } from "./wait";

/** The id of a row's link, which the focus after "עוד שחקנים" looks for. */
const linkId = (id: number) => `player-${id}`;

/** The first rows' pages are asked for ahead; past them a list of hundreds would ask for all. */
const PREFETCHED = 10;

type Props = { rows: readonly PlayerRow[]; filters: PlayersFilters };

/** "כל השחקנים": the search box over the list. The server picks and sorts, so only the rows on
 * screen are sent. A table on a desktop, two lines a player on a phone. */
export function ListView({ rows, filters }: Props) {
  const view = listView(rows, filters);
  const filtered = isListFiltered(filters);
  const unit = scoredUnit(filters.sport);
  const next = view.rows.length;
  const nextRow = view.more > 0 ? listView(rows, { ...filters, show: next + view.more }) : null;
  const focus = nextRow?.rows[next];
  return (
    <div id="results" className={styles.results}>
      <SectionCard
        id="list-heading"
        title={PLAYERS_TAB_LABEL.all}
        action={<span className={styles.total}>{playersCountText(rows.length)}</span>}
      >
        <FilterBox key={filters.sport} filters={filters} decades={decadeOptions(rows)} />
        <p className="sr-only" role="status">
          {filtered ? playersFoundText(view.found) : ""}
        </p>
        <PlayersWait filtered={filtered} rows>
          <div className={styles.list}>
            {view.found === 0 ? (
              <p className={styles.none}>
                <b>{PLAYERS_NONE_TITLE}</b>
                <br />
                {PLAYERS_NONE_TEXT}
              </p>
            ) : (
              <>
                <table className={styles.table}>
                  <caption className="sr-only">{PLAYERS_TAB_LABEL.all}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{PLAYERS_HEAD.name}</th>
                      <th scope="col">{PLAYERS_HEAD.position}</th>
                      <th scope="col">{PLAYERS_HEAD.years}</th>
                      <th scope="col">{PLAYERS_HEAD.games}</th>
                      <th scope="col">{unit}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row, at) => (
                      <tr key={row.id}>
                        <th scope="row" className={styles.name}>
                          {row.href === null ? (
                            row.name
                          ) : (
                            <Link
                              id={linkId(row.id)}
                              href={row.href}
                              prefetch={at < PREFETCHED ? undefined : false}
                            >
                              {row.name}
                            </Link>
                          )}
                        </th>
                        <td className={styles.position}>{row.position}</td>
                        <td className={styles.years}>
                          {row.years.map((years, index) => (
                            <span key={years.text}>
                              {index > 0 && ", "}
                              <bdi dir={years.ltr ? "ltr" : "rtl"}>{years.text}</bdi>
                            </span>
                          ))}
                          {row.seasonsNote !== null && ` ${row.seasonsNote}`}
                        </td>
                        <td className={styles.games}>
                          {row.games}
                          <small> {row.gamesWord}</small>
                        </td>
                        <td className={styles.scored}>
                          {row.scored}
                          <small> {scoredUnit(filters.sport, row.oneScored)}</small>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {view.more > 0 && focus !== undefined && (
                  <MoreLink
                    href={paths.players({ ...filters, show: filters.show + SHOWN_STEP })}
                    focusId={linkId(focus.id)}
                    className={cx(pill("navy"), styles.more)}
                  >
                    {morePlayersText(view.more)}
                  </MoreLink>
                )}
                <p className={styles.foot}>{shownOfText(view.rows.length, view.found)}</p>
                {view.note && <p className={styles.foot}>{PLAYERS_LIST_NOTE}</p>}
              </>
            )}
          </div>
        </PlayersWait>
      </SectionCard>
    </div>
  );
}
