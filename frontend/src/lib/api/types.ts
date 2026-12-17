// Aliases of the generated contract types. Never write a response shape by hand.
import type { components, operations } from "./schema.gen";

export type Sport = components["schemas"]["Sport"];
export type SeasonGames = components["schemas"]["SeasonGames"];
export type GameSummary = components["schemas"]["GameSummary"];
export type Record = components["schemas"]["Record"];
export type Score = components["schemas"]["Score"];
export type HomeAwayName = GameSummary["home_away"];
export type ResultName = NonNullable<GameSummary["result"]>;
export type SeasonGamesResponse =
  operations["get_season_games"]["responses"][200]["content"]["application/json"];
