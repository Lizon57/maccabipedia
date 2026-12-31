// The season page's games as data: official games only (D82), in a tab per competition kind,
// then a group per competition. Groups follow the shelf (the API sends `achievements` already
// in shelf order), then the other official competitions by their first game. Pure, so the page
// and the tests share it.
import type { GameSummary, SeasonGames } from "../api/types";
import { type GameCardModel, gameCardModel } from "../game-card";
import { type CompetitionKind, KIND_LABEL, KIND_ORDER } from "../labels";
import { competitionHref } from "../routes";

export type CompetitionGroup = {
  competitionId: number;
  name: string;
  /** The competition's page; null when it has none. */
  href: string | null;
  count: number;
  /** In date order. */
  cards: GameCardModel[];
};

export type KindTab = {
  kind: CompetitionKind;
  label: string;
  groups: CompetitionGroup[];
};

function byDate(a: GameSummary, b: GameSummary): number {
  if (a.played_on !== b.played_on) return a.played_on < b.played_on ? -1 : 1;
  return a.id - b.id;
}

/** The kinds the season has, in the fixed order; empty when it has no official game. */
export function seasonGamesModel(data: SeasonGames): KindTab[] {
  const official = data.games.filter((game) => game.competition.official).sort(byDate);

  const byCompetition = new Map<number, GameSummary[]>();
  for (const game of official) {
    const list = byCompetition.get(game.competition.id) ?? [];
    list.push(game);
    byCompetition.set(game.competition.id, list);
  }

  // Shelf order first; a shelf competition with no games has no group. Then the rest, in
  // the order of their first game (the Map keeps insertion order, and games are by date).
  const order = new Set<number>();
  for (const entry of data.achievements) {
    if (byCompetition.has(entry.competition.id)) order.add(entry.competition.id);
  }
  for (const id of byCompetition.keys()) order.add(id);
  const ordered = [...order].map((id) => byCompetition.get(id) ?? []);

  return KIND_ORDER.map((kind) => ({
    kind,
    label: KIND_LABEL[kind],
    groups: ordered.flatMap((games) => {
      const competition = games[0]?.competition;
      if (competition?.kind !== kind) return [];
      return [
        {
          competitionId: competition.id,
          name: competition.name,
          href: competitionHref(data.sport, data.competition_pages[competition.id] ?? null),
          count: games.length,
          cards: games.map((game) => gameCardModel(game, data.sport)),
        },
      ];
    }),
  })).filter((tab) => tab.groups.length > 0);
}

/** All the games of the tabs, for the games bar's count. */
export function gamesCount(kinds: readonly KindTab[]): number {
  return kinds.reduce(
    (sum, kind) => sum + kind.groups.reduce((inKind, group) => inKind + group.count, 0),
    0,
  );
}
