// What each collectible of a game is called (T182, T186).
import type { GameDetail } from "../api/types";

export const NAMES: Record<GameDetail["items"][number]["kind"], string> = {
  ticket: "כרטיס המשחק",
  poster: "כרזת המשחק",
  program: "תוכניית המשחק",
  scarf: "צעיף המשחק",
  season_card: "מנוי",
};
