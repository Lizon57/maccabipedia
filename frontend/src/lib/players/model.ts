// The players portal's view-model (T44): the banner and the open tab, from the address and that
// tab's answer. Pure.
import type {
  CurrentSquad,
  PlayerLeaders,
  PlayerList,
  PlayerRow,
  PlayerTitles,
  Sport,
  SquadMember,
} from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { playersCountText } from "../labels";
import { SPORTS } from "../params";
import { photoOf } from "../player/photos";
import type { FilterPanelModel } from "../portal/filter-panel";
import { paths } from "../routes";
import { isListFiltered, type PlayersFilters, type PlayersTab, TABS } from "./address";
import { playersSlides } from "./banner";
import { type LeadersTabModel, leadersTabModel } from "./leaders";
import { fittingFilters, keptOn, playersChips, playersPanel } from "./panel";
import { type ListModel, listModel, type Option, sortOptions } from "./select";
import { type SquadModel, squadModel } from "./squad";

/** The other branches' players, there while a filter is on: they say what a move there keeps. */
type Others<Player> = Partial<Record<Sport, readonly Player[]>>;

/** The open tab's answer, and with it the other branches' players. */
export type PlayersAnswers =
  | {
      tab: "squad";
      squad: CurrentSquad;
      today: string;
      others?: Others<Pick<SquadMember, "origin">>;
    }
  | { tab: "leaders"; leaders: PlayerLeaders; titles: PlayerTitles; others?: Others<PlayerRow> }
  | { tab: "all"; list: PlayerList; others?: Others<PlayerRow> };

export type PlayersContentModel =
  | { tab: "squad"; squad: SquadModel }
  | ({ tab: "leaders" } & LeadersTabModel)
  | {
      tab: "all";
      list: ListModel;
      /** "798 שחקנים": the branch's, whatever is chosen. */
      total: string;
      panel: FilterPanelModel;
      /** The orders, the usual one's value "". */
      sorts: Option[];
      /** What is chosen, the search too; pressing one lets go of it. */
      chips: { key: string; label: string; href: string }[];
      filtered: boolean;
    };

export type PlayersModel = {
  filters: PlayersFilters;
  /** Each branch's address: it keeps the tab, and the filters that leave someone there. */
  branchHrefs: Readonly<Record<Sport, string>>;
  /** Each tab's address: it keeps the filters that tab has. */
  tabHrefs: Readonly<Record<PlayersTab, string>>;
  slides: BannerSlide[];
  content: PlayersContentModel;
};

function contentModel(filters: PlayersFilters, answers: PlayersAnswers): PlayersContentModel {
  switch (answers.tab) {
    case "squad":
      return { tab: "squad", squad: squadModel(answers.squad, answers.today, filters) };
    case "leaders":
      return { tab: "leaders", ...leadersTabModel(filters, answers.leaders, answers.titles) };
    case "all": {
      const rows = answers.list.players;
      const list = listModel(rows, filters, photoOf);
      return {
        tab: "all",
        list,
        total: playersCountText(rows.length),
        panel: playersPanel(rows, filters, list.found),
        sorts: sortOptions(filters.sport),
        chips: playersChips(filters),
        filtered: isListFiltered(filters),
      };
    }
  }
}

/** The filters a branch's link keeps; `moved`: those that may go along. */
function keptFor(moved: PlayersFilters, sport: Sport, answers: PlayersAnswers): PlayersFilters {
  if (answers.tab === "squad") {
    // The current squad's tab filters by origin alone, and its squad has names with no row.
    const members = answers.others?.[sport];
    const nobody = members?.every((member) => member.origin !== moved.origin);
    return nobody ? { ...moved, origin: null } : moved;
  }
  const own = answers.tab === "all" && sport === moved.sport ? answers.list.players : null;
  const rows = own ?? answers.others?.[sport];
  // No rows: the open branch, or nothing is filtered.
  return rows === undefined ? moved : keptOn(moved, sport, rows);
}

export function playersModel(asked: PlayersFilters, answers: PlayersAnswers): PlayersModel {
  const filters = answers.tab === "all" ? fittingFilters(asked, answers.list.players) : asked;
  // The search and the order stay behind on a move.
  const moved = { ...filters, q: "", sort: "games", squadSort: "position", show: 0 } as const;
  const branchHrefs = Object.fromEntries(
    SPORTS.map((sport) => [sport, paths.players({ ...keptFor(moved, sport, answers), sport })]),
  ) as Record<Sport, string>;
  const tabHrefs = Object.fromEntries(
    TABS.map((tab) => [tab, paths.players({ ...moved, tab })]),
  ) as Record<PlayersTab, string>;
  const slides = playersSlides();
  return { filters, slides, branchHrefs, tabHrefs, content: contentModel(filters, answers) };
}
