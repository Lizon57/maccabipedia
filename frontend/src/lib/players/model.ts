// The players portal's view-model (T44): the banner and the open tab, from the address and that
// tab's answer. Pure.
import type {
  CupName,
  CurrentSquad,
  PlayerLeaders,
  PlayerList,
  PlayerTitles,
  Sport,
} from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { playersCountText } from "../labels";
import type { LeadersModel } from "../leaders";
import { SPORTS } from "../params";
import { photoOf } from "../player/photos";
import type { FilterPanelModel } from "../portal/filter-panel";
import { paths } from "../routes";
import { type TitledModel, titledModel } from "../titled-players";
import { isListFiltered, type PlayersFilters } from "./address";
import { playersSlides } from "./banner";
import { playerLeadersModel } from "./leaders";
import { fittingFilters, playersChips, playersPanel } from "./panel";
import { type ListModel, listModel, type Option, sortOptions } from "./select";
import { type SquadModel, squadModel } from "./squad";

/** The open tab's answer. */
export type PlayersAnswers =
  | { tab: "squad"; squad: CurrentSquad; today: string }
  | { tab: "leaders"; leaders: PlayerLeaders; titles: PlayerTitles }
  | { tab: "all"; list: PlayerList };

export type PlayersContentModel =
  | { tab: "squad"; squad: SquadModel }
  | { tab: "leaders"; titled: TitledModel | null; cups: CupName[]; leaders: LeadersModel }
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
  /** Each branch's address: it keeps the tab and drops the filters. */
  branchHrefs: Readonly<Record<Sport, string>>;
  slides: BannerSlide[];
  content: PlayersContentModel;
};

function contentModel(filters: PlayersFilters, answers: PlayersAnswers): PlayersContentModel {
  switch (answers.tab) {
    case "squad":
      return { tab: "squad", squad: squadModel(answers.squad, answers.today) };
    case "leaders":
      return {
        tab: "leaders",
        titled: titledModel(answers.titles),
        cups: answers.titles.cups,
        leaders: playerLeadersModel(answers.leaders),
      };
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

export function playersModel(asked: PlayersFilters, answers: PlayersAnswers): PlayersModel {
  const filters = answers.tab === "all" ? fittingFilters(asked, answers.list.players) : asked;
  const branchHrefs = Object.fromEntries(
    SPORTS.map((sport) => [sport, paths.players({ sport, tab: filters.tab })]),
  ) as Record<Sport, string>;
  return { filters, slides: playersSlides(), branchHrefs, content: contentModel(filters, answers) };
}
