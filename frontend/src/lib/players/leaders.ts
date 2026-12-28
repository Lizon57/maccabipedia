// The all-time leaders of the players portal (T44) as the shared block's data (`ui/leaders`, the
// season's and the opponent's). The API answers a list with its kinds of competition; the block
// wants a kind with its lists, so they are turned round here. Pure.
import type { LeaderKindName, PlayerLeaders } from "../api/types";
import { kindLabel } from "../kinds";
import {
  LEADERS_TITLE,
  leadersMissingText,
  PLAYERS_LEADERS_NOTE,
  playersCountText,
} from "../labels";
import {
  cardRows,
  type LeaderCardModel,
  type LeaderKindModel,
  type LeadersModel,
  leaderTitle,
} from "../leaders";

const KINDS: readonly LeaderKindName[] = ["all", "league", "cup", "international"];

/** A tab per kind the branch played in: a kind with no list at all has no tab. */
export function playerLeadersModel(data: PlayerLeaders): LeadersModel {
  const { sport } = data;
  const [people, rowsAs] = cardRows(data.people);
  const kinds = KINDS.map((kind): LeaderKindModel => {
    const cards: LeaderCardModel[] = [];
    const missing: string[] = [];
    for (const { stat, kinds: lists } of data.lists) {
      const list = lists.find((each) => each.kind === kind);
      const title = leaderTitle(sport, stat);
      if (list === undefined || list.rows.length === 0) {
        missing.push(title);
        continue;
      }
      cards.push({
        stat,
        id: `players-${sport}-${kind}-${stat}`,
        title,
        countText: playersCountText(list.count),
        rows: rowsAs(list.rows),
        people,
        partial: null,
        fullList:
          list.count > list.rows.length
            ? `/api/sports/${sport}/players/leaders/${kind}/${stat}`
            : null,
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
