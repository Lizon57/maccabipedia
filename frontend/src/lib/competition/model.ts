// What the competition page shows (T134), as data: the competition, its numbers, its seasons and
// its games. Pure, so the page and the tests share it; the record table, memory games and leaders
// are the shared model's.
import type { CompetitionPage, CompetitionSeason, CupName, Sport } from "../api/types";
import type { CrumbItem } from "../crumbs";
import { formatNumber, scoreText } from "../format";
import { gameRow } from "../games-list/rows";
import { gamesWord, ONE_GAME_LABEL, SPORT_LABEL, VENUE_MEMORY_LABEL } from "../labels";
import {
  type Fact,
  type RecordPage,
  type RecordViewModel,
  recordColumns,
  recordView,
} from "../record-page/model";
import { links } from "../routes";
import { COMPETITION_IDS } from "./section-ids";
import {
  COMPETITIONS_CRUMB,
  otherNamesText,
  runnerUpText,
  seasonsLine,
  WON_TEXT,
  winsWord,
} from "./words";

export type SeasonResult = { key: string; text: string | null; won: boolean };

export type TitleGameModel = {
  href: string | null;
  /** Maccabi first; "–" with no score. */
  score: string;
  opponent: string;
  penalties: boolean;
};

export type SeasonRow = {
  key: number;
  season: string;
  href: string | null;
  /** That season's name of the competition; null when it is the page's. */
  name: string | null;
  results: SeasonResult[];
  won: boolean;
  titleGame: TitleGameModel | null;
  /** The season's record; all null with a result and no game: not known, not zero. */
  games: string | null;
  wins: string | null;
  draws: string | null;
  losses: string | null;
};

export type SeasonsModel = {
  /** Newest first. */
  rows: SeasonRow[];
  /** The number beside the section's title. */
  count: string;
  /** The titles won, said on the switch (two in one season are two); null: no switch (under 3). */
  switchWins: number | null;
  cup: CupName;
  hasDraw: boolean;
  /** Some season has a marked title game: the column is there. */
  hasTitleGame: boolean;
};

export type CompetitionModel = {
  /** The `<h1>`: the latest name. */
  name: string;
  /** Names the branch: a competition of one name is in more than one. */
  pageTitle: string;
  breadcrumb: CrumbItem[];
  /** The line under the name, in parts. */
  where: string[];
  /** The yellow box: the wins, and with none the games. */
  count: number;
  word: string;
  facts: (Fact & { score?: string })[];
  seasons: SeasonsModel;
  /** 2 games and more: the balance table. */
  balance: boolean;
  /** 6 games and more: the contents list, the leaders and the games to remember. */
  full: boolean;
  record: RecordPage;
  view: RecordViewModel;
};

/** The least won seasons that get the switch (the owner's choice). */
const SWITCH_FROM = 3;

/** The rows the switch leaves. */
export function shownSeasons(rows: readonly SeasonRow[], wonOnly: boolean): readonly SeasonRow[] {
  return wonOnly ? rows.filter((row) => row.won) : rows;
}

function seasonRow(row: CompetitionSeason, sport: Sport, pageName: string): SeasonRow {
  const results = row.achievements.map((each, i) => {
    const won = each.title !== null;
    const text = won ? WON_TEXT : each.stage;
    return {
      // One competition can end twice in a season with no edition to tell them apart.
      key: `${each.competition.id}-${i}`,
      text: each.edition !== null && text !== null ? `${each.edition}: ${text}` : text,
      won,
    };
  });
  const game = row.title_game;
  const number = (value: number) => (row.games === 0 ? null : formatNumber(value));
  return {
    key: row.season.id,
    season: row.season.label,
    href: links.season(sport, row.season.slug),
    name: row.name === pageName ? null : row.name,
    results: results.length > 0 ? results : [{ key: "none", text: null, won: false }],
    won: results.some((each) => each.won),
    titleGame:
      game === null
        ? null
        : {
            href: links.game(sport, game.id),
            score: game.score === null ? "–" : scoreText(game.score),
            opponent: game.opponent.name,
            penalties: game.penalties !== null,
          },
    games: number(row.games),
    wins: number(row.wins),
    draws: number(row.draws),
    losses: number(row.losses),
  };
}

export function competitionModel(page: CompetitionPage): CompetitionModel {
  const { sport, id, won } = page;
  const count = page.view.record.games;
  const columns = recordColumns(sport, page.view.record.draws);
  const view = recordView(page.view, {
    sport,
    key: "all",
    columns,
    memoryLabels: VENUE_MEMORY_LABEL,
    leadersPrefix: "competition-leaders",
    leaderListAddress: (kind, stat) =>
      `/api/sports/${sport}/competitions/${id}/leaders/${kind}/${stat}`,
  });
  const games = page.games.map((game) => gameRow(game, sport));
  const [only] = page.games;
  const [row] = games;
  // One game: its result, as on the venue page.
  const facts: CompetitionModel["facts"] =
    count !== 1
      ? view.facts
      : only === undefined || row === undefined || only.result === null
        ? [{ label: ONE_GAME_LABEL, value: "–" }]
        : [{ label: ONE_GAME_LABEL, value: row.words, ...(only.score && { score: row.score }) }];
  const rows = page.seasons.map((season) => seasonRow(season, sport, page.name));
  const newest = rows[0];
  const oldest = rows.at(-1);
  const where = [
    newest === undefined || oldest === undefined
      ? null
      : seasonsLine(page.seasons_count, oldest.season, newest.season),
    page.runner_up > 0 ? runnerUpText(page.runner_up) : null,
    page.names.length > 0 ? otherNamesText(page.names) : null,
  ].filter((part) => part !== null);
  return {
    name: page.name,
    pageTitle: `${page.name} · ${SPORT_LABEL[sport]}`,
    breadcrumb: [
      { key: "sport", label: SPORT_LABEL[sport], href: links.sport(sport) },
      { key: "competitions", label: COMPETITIONS_CRUMB, href: links.competitions({ sport }) },
      { key: "name", label: page.name, href: null, plain: true, phoneHidden: false },
    ],
    where,
    count: won > 0 ? won : count,
    word: won > 0 ? winsWord(won) : gamesWord(count),
    facts:
      won > 0 && count !== 1
        ? [{ label: gamesWord(2), value: formatNumber(count) }, ...facts]
        : facts,
    seasons: {
      rows,
      count: formatNumber(page.seasons_count),
      switchWins: won >= SWITCH_FROM ? won : null,
      cup: page.cup,
      hasDraw: columns.hasDraw,
      hasTitleGame: rows.some((each) => each.titleGame !== null),
    },
    balance: count > 1,
    full: count > 5,
    record: {
      ...columns,
      sport,
      ids: COMPETITION_IDS,
      firstGames: games,
      gamesAddress: count > games.length ? `/api/sports/${sport}/competitions/${id}/games` : null,
      seasonsHref: links.sportsSeasons({ sport }),
    },
    view,
  };
}
