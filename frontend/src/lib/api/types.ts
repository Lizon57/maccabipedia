// Aliases of the generated contract types. Never write a response shape by hand.
import type { components } from "./schema.gen";

export type Sport = components["schemas"]["Sport"];
export type GameDetail = components["schemas"]["GameDetail"];
export type GameLink = components["schemas"]["GameLink"];
export type Score = components["schemas"]["Score"];
export type HomeAwayName = NonNullable<GameDetail["home_away"]>;
export type ResultName = NonNullable<GameDetail["result"]>;
export type AwardedName = NonNullable<GameDetail["awarded"]>;
export type PenaltiesName = NonNullable<GameDetail["penalties"]>;

// Season page and seasons list.
export type SeasonGames = components["schemas"]["SeasonGames"];
export type SeasonSummary = components["schemas"]["SeasonSummary"];
export type SeasonRef = components["schemas"]["SeasonRef"];
export type SeasonRecord = components["schemas"]["Record"];
export type GameSummary = components["schemas"]["GameSummary"];
export type CompetitionRef = components["schemas"]["CompetitionRef"];
export type Achievement = components["schemas"]["Achievement"];
export type TitleName = NonNullable<Achievement["title"]>;

// The game boxscore (T15): lineups, football events, period scores.
export type Boxscore = components["schemas"]["Boxscore"];
export type BoxscoreSide = components["schemas"]["Side"];
export type PlayerLine = components["schemas"]["PlayerLine"];
export type FootballEvent = components["schemas"]["FootballEvent"];
export type TeamSide = FootballEvent["side"];
export type BoxscorePeriod = components["schemas"]["Period"];

// The season squad (T30): coaches, staff and players of the season page.
export type Squad = components["schemas"]["Squad"];
export type SquadCoach = components["schemas"]["SquadCoach"];
export type SquadStaff = components["schemas"]["SquadStaff"];
export type SquadPlayer = components["schemas"]["SquadPlayer"];
export type PositionName = NonNullable<SquadPlayer["position"]>;
