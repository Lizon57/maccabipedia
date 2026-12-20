// Aliases of the generated contract types. Never write a response shape by hand.
import type { components } from "./schema.gen";

export type Sport = components["schemas"]["Sport"];
export type GameDetail = components["schemas"]["GameDetail"];
export type GameLink = components["schemas"]["GameLink"];
export type Score = components["schemas"]["Score"];
export type HomeAwayName = GameDetail["home_away"];
export type ResultName = NonNullable<GameDetail["result"]>;
export type AwardedName = NonNullable<GameDetail["awarded"]>;
export type PenaltiesName = NonNullable<GameDetail["penalties"]>;
