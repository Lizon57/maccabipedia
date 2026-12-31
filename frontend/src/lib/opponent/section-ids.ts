// The ids of the opponent page's headings: the sections set them and the table of contents links to
// them, so both read them from here.
export const COLLECT_HEADING = "opponent-collect";
export const LEADERS_HEADING = "opponent-leaders-heading";
export const BALANCE_HEADING = "opponent-balance";
export const MEMORY_HEADING = "opponent-memory";
export const GAMES_HEADING = "opponent-games";

/** The ids of the sections shared with the venue page. */
export const OPPONENT_IDS = {
  leaders: LEADERS_HEADING,
  balance: BALANCE_HEADING,
  memory: MEMORY_HEADING,
  games: GAMES_HEADING,
} as const;
