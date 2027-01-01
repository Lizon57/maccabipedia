// The songs portal's words for its tiles (T54).
import { scoreText } from "../format";
import type { Words } from "../tile";

/** "בכורה מול הפועל חיפה, 0:1"; no score, no numbers. */
export const premiereText = (
  opponent: string,
  score: { maccabi: number; opponent: number } | null,
): Words => [`בכורה מול ${opponent}`, ...(score === null ? [] : [", ", { ltr: scoreText(score) }])];
