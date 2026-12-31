import { FilterPanel } from "@/components/ui/filter-panel/filter-panel";
import { ListHead } from "@/components/ui/filter-panel/list-head";
import { MoreLink } from "@/components/ui/links/more-link";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import type { Sport } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import {
  morePlayersText,
  PLAYERS_LIST_NOTE,
  PLAYERS_NONE_TITLE,
  PLAYERS_TAB_LABEL,
  PORTAL_NONE_TEXT,
  playersCountText,
  shownOfText,
} from "@/lib/labels";
import { type PlayersFilters, SHOWN_STEP } from "@/lib/players/address";
import type { PlayersContentModel } from "@/lib/players/model";
import { type PlayerRowModel, scoredUnit } from "@/lib/players/select";
import { paths } from "@/lib/routes";
import styles from "./list-view.module.css";
import { PlayerTile, tileName } from "./player-tile";
import { PlayersWait } from "./wait";

/** The id of a row's link, which the focus after "עוד שחקנים" looks for. */
const linkId = (id: number) => `player-${id}`;

function Tile({ row, sport }: { row: PlayerRowModel; sport: Sport }) {
  return (
    <PlayerTile id={linkId(row.id)} href={row.href} photo={row.photo}>
      <span className={styles.about}>
        <span>
          <strong className={tileName}>{row.name}</strong>
          <span className={styles.facts}>
            {row.position !== "" && `${row.position} · `}
            {row.years.map((years, index) => (
              <span key={years.text}>
                {index > 0 && ", "}
                <bdi dir={years.ltr ? "ltr" : "rtl"}>{years.text}</bdi>
              </span>
            ))}
            {row.seasonsNote !== null && ` ${row.seasonsNote}`}
          </span>
        </span>
        <span className={styles.numbers}>
          <span className={styles.number}>
            <b>{row.games}</b> <small>{row.gamesWord}</small>
          </span>
          <span className={styles.number}>
            <b>{row.scored}</b> <small>{scoredUnit(sport, row.oneScored)}</small>
          </span>
        </span>
      </span>
    </PlayerTile>
  );
}

type Props = {
  filters: PlayersFilters;
  content: Extract<PlayersContentModel, { tab: "all" }>;
};

/** "כל השחקנים": the list with its search and filters. The server picks and sorts, so only the rows on
 * screen are sent. A tile a player. */
export function ListView({ filters, content }: Props) {
  const { list: view, total, panel, sorts, chips, filtered } = content;
  return (
    <div id="results" className={styles.results}>
      <SectionCard id="list-heading" title={PLAYERS_TAB_LABEL.all} fold={false} note={total}>
        <FilterPanel key={filters.sport} model={panel}>
          <ListHead
            found={view.found === 0 ? PLAYERS_NONE_TITLE : playersCountText(view.found)}
            sorts={sorts}
            chips={chips}
            clearHref={panel.clearHref}
          />
          <PlayersWait filtered={filtered} tiles>
            <div className={styles.list}>
              {view.found === 0 ? (
                <p className={styles.none}>
                  <b>{PLAYERS_NONE_TITLE}</b>
                  <br />
                  {PORTAL_NONE_TEXT}
                </p>
              ) : (
                <>
                  <ul className={styles.cards} aria-label={PLAYERS_TAB_LABEL.all}>
                    {view.rows.map((row) => (
                      <li key={row.id}>
                        <Tile row={row} sport={filters.sport} />
                      </li>
                    ))}
                  </ul>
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
        </FilterPanel>
      </SectionCard>
    </div>
  );
}
