import { MoreLink } from "@/components/ui/links/more-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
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
import { type PlayersFilters, SHOWN_STEP } from "@/lib/players/address";
import type { PlayersContentModel } from "@/lib/players/model";
import { scoredUnit } from "@/lib/players/select";
import { paths } from "@/lib/routes";
import { FilterBox } from "./filter-box";
import styles from "./list-view.module.css";
import { PlayersWait } from "./wait";

/** The id of a row's link, which the focus after "עוד שחקנים" looks for. */
const linkId = (id: number) => `player-${id}`;

type Props = {
  filters: PlayersFilters;
  content: Extract<PlayersContentModel, { tab: "all" }>;
};

/** "כל השחקנים": the search box over the list. The server picks and sorts, so only the rows on
 * screen are sent. A table on a desktop, two lines a player on a phone. */
export function ListView({ filters, content }: Props) {
  const { list: view, decades, filtered } = content;
  const unit = scoredUnit(filters.sport);
  return (
    <div id="results" className={styles.results}>
      <SectionCard
        id="list-heading"
        title={PLAYERS_TAB_LABEL.all}
        action={<span className={styles.total}>{playersCountText(view.found)}</span>}
      >
        <FilterBox key={filters.sport} filters={filters} decades={decades} />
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
                    {view.rows.map((row) => (
                      <tr key={row.id}>
                        <th scope="row" className={styles.name}>
                          {row.href === null ? (
                            row.name
                          ) : (
                            <SiteLink id={linkId(row.id)} href={row.href}>
                              {row.name}
                            </SiteLink>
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
                {view.more > 0 && view.nextId !== null && (
                  <MoreLink
                    href={paths.players({ ...filters, show: filters.show + SHOWN_STEP })}
                    focusId={linkId(view.nextId)}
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
