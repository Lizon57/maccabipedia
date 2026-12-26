// The ids of the season page's headings and tab panels: the sections set them and the table of
// contents links to them, so both read them from here (T38).
import type { CompetitionKind } from "../labels";

export const COLLECT_HEADING = "collect-heading";
export const SQUAD_HEADING = "squad-heading";
export const STAFF_HEADING = "squad-staff-heading";
export const LEADERS_HEADING = "leaders-heading";
export const GAMES_HEADING = "games-heading";
/** Starts the ids of the leaders' panels (`leaders-league`). */
export const LEADERS_PREFIX = "leaders";

export const positionHeadingId = (key: string): string => `squad-position-${key}`;
export const competitionHeadingId = (competitionId: number): string =>
  `games-competition-${competitionId}`;
/** The panel of a kind's tab, and so its `#` address. */
export const kindPanelId = (kind: CompetitionKind): string => `games-${kind}`;
