// The all-time leaders of the players portal (T44) as data: a card per list, each with its four
// kinds of competition. The card itself is the season page's (`LeaderCard`). Pure.
import type { LeaderKindName, LeaderStatName, PlayerLeaders, Sport } from "../api/types";
import { kindLabel } from "../kinds";
import {
  differentPlayersText,
  PLAYERS_BASKETBALL_ASSISTS_TITLE,
  PLAYERS_KIND_ALL_LABEL,
  PLAYERS_LEADER_TITLE,
} from "../labels";
import { cardRows, type LeaderCardModel } from "../leaders";

export type PlayerLeaderCardModel = {
  stat: LeaderStatName;
  /** Also the key under which the card keeps the chosen kind. */
  id: string;
  kinds: { kind: LeaderKindName; label: string; card: LeaderCardModel }[];
};

function titleOf(sport: Sport, stat: LeaderStatName): string {
  if (sport === "basketball" && stat === "assists") return PLAYERS_BASKETBALL_ASSISTS_TITLE;
  return PLAYERS_LEADER_TITLE[stat] ?? stat;
}

export function playerLeadersModel(data: PlayerLeaders): PlayerLeaderCardModel[] {
  const [people, rowsAs] = cardRows(data.people);
  return data.lists.map((list) => {
    const id = `players-${data.sport}-${list.stat}`;
    return {
      stat: list.stat,
      id,
      kinds: list.kinds.map((kind) => ({
        kind: kind.kind,
        label: kind.kind === "all" ? PLAYERS_KIND_ALL_LABEL : kindLabel(kind.kind),
        card: {
          stat: list.stat,
          id: `${id}-${kind.kind}`,
          title: titleOf(data.sport, list.stat),
          countText: differentPlayersText(kind.count),
          rows: rowsAs(kind.rows),
          people,
          partial: null,
          fullList:
            kind.count > kind.rows.length
              ? `/api/sports/${data.sport}/players/leaders/${kind.kind}/${list.stat}`
              : null,
        },
      })),
    };
  });
}
