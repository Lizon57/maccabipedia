// The all-time leaders of the players portal (T44) as the shared block's data (`ui/leaders`, the
// season's and the opponent's). The API answers a list with its kinds of competition; the block
// wants a kind with its lists, so they are turned round here. And the tab "שיאנים" whole: its
// filters (T197), the most titled and the lists. Pure.
import type { CupName, LeaderKindName, PlayerLeaders, PlayerTitles, Sport } from "../api/types";
import type { Drop } from "../drop";
import { kindLabel } from "../kinds";
import {
  ALL_TIME_NOTE,
  LEADERS_TITLE,
  leadersMissingText,
  leastGamesText,
  PER_LABEL,
  PER_TITLE,
  PLAYERS_LEADERS_NOTE,
  PLAYERS_NONE_TITLE,
  playersCountText,
} from "../labels";
import {
  cardRows,
  type LeaderCardModel,
  type LeaderKindModel,
  type LeadersModel,
  leaderTitle,
} from "../leaders";
import {
  cupDrop,
  filtersKey,
  type LeaderFilters,
  leadersApiQuery,
  NO_LEADER_FILTERS,
  whoDrops,
} from "../player-filters";
import { paths } from "../routes";
import { type TitledModel, titledModel } from "../titled-players";
import { PERS } from "./address";

const KINDS: readonly LeaderKindName[] = ["all", "league", "cup", "international"];

/** The digits after the point of an average, as the API rounds it. */
const decimalsOf = (sport: Sport): number => (sport === "football" ? 2 : 1);

/** A tab per kind the branch has a list in, with or without what the filters leave: a filter never
 * removes a tab. */
export function playerLeadersModel(
  data: PlayerLeaders,
  filters: LeaderFilters = NO_LEADER_FILTERS,
): LeadersModel {
  const { sport } = data;
  const query = leadersApiQuery(filters);
  const [people, rowsAs] = cardRows(data.people);
  const kinds = KINDS.map((kind): LeaderKindModel => {
    const cards: LeaderCardModel[] = [];
    const missing: string[] = [];
    let least: number | null = null;
    for (const { stat, kinds: lists } of data.lists) {
      const list = lists.find((each) => each.kind === kind);
      const title = leaderTitle(sport, stat);
      if (list === undefined || !list.recorded) {
        missing.push(title);
        continue;
      }
      least = list.least;
      cards.push({
        stat,
        id: `players-${sport}-${kind}-${stat}${filtersKey(query)}`,
        title,
        countText: list.count > 0 ? playersCountText(list.count) : "",
        rows: rowsAs(list.rows),
        people,
        partial: null,
        fullList:
          list.count > list.rows.length
            ? `/api/sports/${sport}/players/leaders/${kind}/${stat}${query}`
            : null,
        empty: PLAYERS_NONE_TITLE,
        ...(list.least !== null && { decimals: decimalsOf(sport) }),
      });
    }
    return {
      kind,
      label: kindLabel(kind),
      panelId: `players-${sport}-${kind}`,
      cards,
      missing: missing.length > 0 ? leadersMissingText(missing) : null,
      notEnough: null,
      star: PLAYERS_LEADERS_NOTE,
      ...(least !== null && { least: leastGamesText(least) }),
    };
  }).filter(({ kind, cards }) => kind === "all" || cards.length > 0);
  return {
    title: LEADERS_TITLE,
    kinds,
    tabs: kinds.length > 1,
    first: 0,
    none: null,
    narrow: sport === "volleyball",
  };
}

export type LeadersTabModel = {
  /** "שחקן בית או זר", "עמדה", "מתי": over both blocks. */
  drops: Drop[];
  /** The address without them; null with none chosen. */
  clearHref: string | null;
  /** "המספרים הם מכל השנים במכבי", with a decade chosen. */
  note: string | null;
  titled: TitledModel | null;
  cups: CupName[];
  leaders: LeadersModel;
  /** "סך הכול" or "ממוצע למשחק", beside the lists' tabs. */
  per: Drop;
};

/** The tab "שיאנים". ``filters``: those that fit the sport (`askFitting`). */
export function leadersTabModel(
  filters: LeaderFilters,
  leaders: PlayerLeaders,
  titles: PlayerTitles,
): LeadersTabModel {
  const { sport } = leaders;
  const hrefOf = (change: Partial<LeaderFilters>) =>
    paths.players({ ...filters, ...change, sport, tab: "leaders" });
  const chosen = [filters.origin, filters.position, filters.when].some((each) => each !== null);
  return {
    drops: whoDrops(sport, leaders.decades),
    clearHref: chosen ? hrefOf({ origin: null, position: null, when: null }) : null,
    note: typeof filters.when === "number" ? ALL_TIME_NOTE : null,
    titled: titledModel(titles, filters, {
      drops: [cupDrop(titles.cups)],
      clearHref: hrefOf({ origin: null, position: null, when: null, cup: null }),
      // "הכול" clears the title, and the other filters have their "ניקוי" over the block
      clearInRow: false,
    }),
    cups: titles.cups,
    leaders: playerLeadersModel(leaders, filters),
    per: {
      key: "per",
      label: PER_TITLE,
      choices: PERS.map((per) => ({
        value: per === "total" ? "" : per,
        label: PER_LABEL[per],
      })),
    },
  };
}
