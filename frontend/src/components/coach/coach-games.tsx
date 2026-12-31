"use client";

import { type GameColumn, GamesList } from "@/components/ui/games-list/games-list";
import { useGamesList } from "@/components/ui/games-list/use-games-list";
import type { Sport } from "@/lib/api/types";
import type { CoachGamesModel } from "@/lib/coach/model";

export const COACH_GAMES_HEADING = "coach-games";

const COLUMNS: GameColumn[] = ["competition", "stage", "opponent-link", "place", "season"];

/** "כל המשחקים" of one coach: the shared list, with nothing to choose. */
export function CoachGames({ games, sport }: { games: CoachGamesModel; sport: Sport }) {
  const list = useGamesList({
    id: COACH_GAMES_HEADING,
    first: games.first,
    total: games.total,
    address: games.address,
    sport,
    name: null,
    rows: [],
  });
  return (
    <GamesList
      id={COACH_GAMES_HEADING}
      games={list}
      columns={COLUMNS}
      resetKey={sport}
      seasonsHref={games.seasonsHref}
    />
  );
}
