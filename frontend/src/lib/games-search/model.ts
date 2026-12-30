// What the game search draws (T13), made of the API's answer. Pure.
import type { GameSearch, ListedGame } from "../api/types";
import { formatNumber, hebrewDate, scoreText } from "../format";
import { type GameCardModel, gameCardModel } from "../game-card";
import { gamesWord, SCORED_LABEL, WIN_PERCENT_LABEL } from "../labels";
import { links } from "../routes";
import {
  GAMES_MOST,
  GAMES_STEP,
  type GamesFilters,
  gamesSearchPath,
  type NamedFilter,
} from "./address";
import { chosenFilters, emptyFilters } from "./filters";
import { FACTS_LABEL, foundText, moreGamesText } from "./words";

export type FactTone = "win" | "draw" | "loss";

export type FactModel = {
  key: string;
  label: string;
  href: string | null;
  score: string;
  tone: FactTone;
  /** "הפועל תל אביב, 19 בדצמבר 1931". */
  detail: string;
};

export type RecordModel = {
  games: { value: string; label: string };
  wins: string;
  /** Null: the sport has no draws. */
  draws: string | null;
  losses: string;
  /** A dash: no game with a result. */
  percent: string;
  percentLabel: string;
  scored: string;
  scoredLabel: string;
  bar: { wins: number; draws: number; losses: number; unknown: number };
};

export type GamesSearchModel = {
  filters: GamesFilters;
  names: Record<NamedFilter, string | null>;
  choices: GameSearch["choices"];
  /** Null unless something is chosen: the branch, the order and nothing else. */
  clearHref: string | null;
  record: RecordModel;
  facts: FactModel[];
  found: string;
  cards: GameCardModel[];
  more: { href: string; focusId: string; text: string } | null;
  /** The most cards a page holds are shown and there are more games. */
  full: boolean;
};

const DASH = "–";

/** A card by its place in the list: what "עוד" moves the focus to, the first new one. */
export const cardId = (index: number) => `found-${index}`;

function fact(
  key: keyof typeof FACTS_LABEL,
  game: ListedGame | null,
  filters: GamesFilters,
): FactModel[] {
  if (game === null) return [];
  return [
    {
      key,
      label: FACTS_LABEL[key],
      href: links.game(filters.sport, game.id),
      score: game.score === null ? DASH : scoreText(game.score),
      tone: game.result ?? "draw",
      detail: `${game.opponent.name}, ${hebrewDate(game.played_on)}`,
    },
  ];
}

function recordModel(found: GameSearch["record"], filters: GamesFilters): RecordModel {
  const { sport } = filters;
  const decided = found.wins + found.draws + found.losses;
  return {
    games: { value: formatNumber(found.games), label: gamesWord(found.games) },
    wins: formatNumber(found.wins),
    draws: sport === "football" || found.draws > 0 ? formatNumber(found.draws) : null,
    losses: formatNumber(found.losses),
    percent: decided === 0 ? DASH : `${Math.round((100 * found.wins) / decided)}%`,
    percentLabel: WIN_PERCENT_LABEL,
    scored: `${formatNumber(found.scored)}:${formatNumber(found.conceded)}`,
    scoredLabel: SCORED_LABEL[sport],
    bar: {
      wins: found.wins,
      draws: found.draws,
      losses: found.losses,
      unknown: found.no_result,
    },
  };
}

export function gamesSearchModel(filters: GamesFilters, found: GameSearch): GamesSearchModel {
  const { sport, show } = filters;
  const cards = found.games.map((game) => gameCardModel(game, sport, true));
  const left = found.total - cards.length;
  return {
    filters,
    names: found.chosen,
    choices: found.choices,
    clearHref:
      chosenFilters(filters).length === 0 && filters.official === ""
        ? null
        : gamesSearchPath({ ...emptyFilters(sport), sort: filters.sort }),
    record: recordModel(found.record, filters),
    facts: [
      ...fact("first", found.first, filters),
      ...fact("last", found.last, filters),
      ...fact("biggest", found.biggest_win, filters),
    ],
    found: foundText(found.total),
    cards,
    more:
      left > 0 && show < GAMES_MOST
        ? {
            href: gamesSearchPath({ ...filters, show: show + GAMES_STEP }),
            focusId: cardId(cards.length),
            text: moreGamesText(GAMES_STEP, left),
          }
        : null,
    full: left > 0 && show >= GAMES_MOST,
  };
}
