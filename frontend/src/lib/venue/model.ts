// What the venue page shows (T148), as data: the place, its numbers and its games. Pure, so the
// page and the tests share it; the record table, memory games and leaders are the shared model's.
import type { VenuePage } from "../api/types";
import type { CrumbItem } from "../crumbs";
import { formatNumber } from "../format";
import { gameRow } from "../games-list/rows";
import {
  gamesWord,
  HOME_GAMES_LABEL,
  ONE_GAME_LABEL,
  openedText,
  SPORT_LABEL,
  seatsText,
  VENUE_MEMORY_LABEL,
  VENUES_WORDS,
} from "../labels";
import {
  type RecordPage,
  type RecordViewModel,
  recordColumns,
  recordView,
} from "../record-page/model";
import { links } from "../routes";
import { placeOf } from "../venues/model";
import { VENUE_IDS } from "./section-ids";

/** `score`: said beside the value, left to right. */
export type VenueFact = { label: string; value: string; score?: string };

export type VenueModel = {
  /** The `<h1>`: the place's one shown name. */
  name: string;
  /** Names the branch: a place can have a page in two. */
  pageTitle: string;
  breadcrumb: CrumbItem[];
  /** The place line's parts, each only when known. */
  where: string[];
  count: number;
  word: string;
  facts: VenueFact[];
  /** One game: only the list of games, and its result as the one fact. */
  single: boolean;
  record: RecordPage;
  view: RecordViewModel;
};

export function venueModel(page: VenuePage): VenueModel {
  const { sport, id } = page;
  const count = page.view.record.games;
  const columns = recordColumns(sport, page.view.record.draws);
  const view = recordView(page.view, {
    sport,
    key: "all",
    columns,
    memoryLabels: VENUE_MEMORY_LABEL,
    leadersPrefix: "venue-leaders",
    leaderListAddress: (kind, stat) => `/api/sports/${sport}/venues/${id}/leaders/${kind}/${stat}`,
  });
  const games = page.games.map((game) => gameRow(game, sport));
  const single = count === 1;
  const [only] = page.games;
  const [row] = games;
  const one: VenueFact[] =
    only === undefined || row === undefined || only.result === null
      ? [{ label: ONE_GAME_LABEL, value: "–" }]
      : [{ label: ONE_GAME_LABEL, value: row.words, ...(only.score && { score: row.score }) }];
  const home: VenueFact[] =
    page.home_games > 0 ? [{ label: HOME_GAMES_LABEL, value: formatNumber(page.home_games) }] : [];
  return {
    name: page.name,
    pageTitle: `${page.name} · ${SPORT_LABEL[sport]}`,
    breadcrumb: [
      { key: "sport", label: SPORT_LABEL[sport], href: links.sport(sport) },
      { key: "venues", label: VENUES_WORDS.title, href: links.venues({ sport }) },
      { key: "name", label: page.name, href: null, plain: true, phoneHidden: false },
    ],
    where: [
      placeOf(page),
      page.opened === null ? null : openedText(page.opened),
      page.seats === null ? null : seatsText(page.seats),
    ].filter((part) => part !== null),
    count,
    word: gamesWord(count),
    facts: single ? one : [...view.facts, ...home],
    single,
    record: {
      ...columns,
      sport,
      ids: VENUE_IDS,
      firstGames: games,
      gamesAddress: count > games.length ? `/api/sports/${sport}/venues/${id}/games` : null,
      seasonsHref: links.sportsSeasons({ sport }),
    },
    view,
  };
}
