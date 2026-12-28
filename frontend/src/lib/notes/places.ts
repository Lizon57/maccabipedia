// The names of the places a note can stand at (T103): the page's notes are kept by them, and the
// section that draws the place looks its number up.
import type { TeamSide } from "../api/types";

export const COACH_PLACE = "coach";
export const TABLE_PLACE = "table";
export const playerPlace = (id: number): string => `player-${id}`;
export const competitionPlace = (id: number): string => `competition-${id}`;
export const sideCoachPlace = (side: TeamSide): string => `coach-${side}`;
export const sideRowPlace = (side: TeamSide, line: number): string => `row-${side}-${line}`;
