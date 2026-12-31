// A basketball coach's best games (T135): the game with the most of each stat.

import type { CoachPage } from "../api/types";
import { formatNumber, shortDate } from "../format";
import { againstText, BEST_GAMES_TITLE, BEST_STAT_LABEL, PLAYERS_LEADERS_NOTE } from "../labels";
import { links } from "../routes";

export type BestGameItem = {
  key: string;
  label: string;
  value: string;
  /** Some games do not record the stat. */
  star: boolean;
  opponent: string;
  date: string;
  href: string | null;
};

export type BestGamesModel = { title: string; items: BestGameItem[]; note: string | null };

export function bestGamesModel(
  page: Pick<CoachPage, "sport" | "best_games">,
): BestGamesModel | null {
  if (page.best_games.length === 0) return null;
  const items = page.best_games.map(({ stat, value, partial, game }) => ({
    key: stat,
    label: BEST_STAT_LABEL[stat],
    value: formatNumber(value),
    star: partial,
    opponent: againstText(game.opponent.name),
    date: shortDate(game.played_on),
    href: links.game(page.sport, game.id),
  }));
  return {
    title: BEST_GAMES_TITLE,
    items,
    note: items.some((item) => item.star) ? PLAYERS_LEADERS_NOTE : null,
  };
}
