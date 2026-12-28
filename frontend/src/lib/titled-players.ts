// The most titled players (T93) as data: the API's `PlayerTitles` into the rows of the one block the
// players portal and the trophy cabinets share. Pure.
import type { CupName, PlayerTitles, Sport } from "./api/types";
import { formatNumber } from "./format";
import { cupName, titlesWord, wonTitleText } from "./labels";
import { links } from "./routes";
import { type Years, yearsOf } from "./years";

export type CupCountView = { cup: CupName; name: string; count: string };

export type TitledRow = {
  id: number;
  name: string;
  href: string | null;
  years: Years;
  titles: string;
  /** "תואר" or "תארים", after the number. */
  word: string;
  cups: CupCountView[];
};

export type TitledModel = {
  sport: Sport;
  /** Also the key under which the block keeps its opened rows. */
  id: string;
  countText: string;
  /** The kinds of cup somebody has, for the drawings and the legend. */
  cups: { cup: CupName; name: string }[];
  /** The first one stands on the stage. */
  rows: TitledRow[];
  /** The API's address of everyone, asked when the block is opened; null when `rows` is everyone. */
  fullList: string | null;
};

export function titledRows(answer: PlayerTitles): TitledRow[] {
  return answer.players.map((player) => ({
    id: player.id,
    name: player.name,
    href: links.player(player.id),
    years: yearsOf(player.first_year, player.last_year, player.current),
    titles: formatNumber(player.titles),
    word: titlesWord(player.titles),
    cups: player.cups.map(({ cup, count }) => ({
      cup,
      name: cupName(answer.sport, cup, count),
      count: formatNumber(count),
    })),
  }));
}

/** Null when nobody of the sport has a title: no block then. */
export function titledModel(answer: PlayerTitles): TitledModel | null {
  if (answer.players.length === 0) return null;
  return {
    sport: answer.sport,
    id: `titled-${answer.sport}`,
    countText: wonTitleText(answer.count),
    cups: answer.cups.map((cup) => ({ cup, name: cupName(answer.sport, cup) })),
    rows: titledRows(answer),
    fullList:
      answer.count > answer.players.length
        ? `/api/sports/${answer.sport}/players/titles/all`
        : null,
  };
}
