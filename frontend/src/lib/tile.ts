// What a tile of a portal says (T54), whatever the portal and the look. Pure: each page's model
// fills it, `components/ui/tile` draws it.
import type { ResultName } from "./api/types";

/** The portal's look, by its line in `page-features.json`. */
export type TileLook = "scoreboard" | "poster";

/** Running text in pieces: an `ltr` one (a score, years) is read left to right on its own. */
export type Words = readonly (string | { ltr: string })[];

export type TileNumber = { value: string; word: string };

export type TileModel = {
  id: number;
  name: string;
  href: string | null;
  badges: readonly string[];
  /** The small line under the name. */
  line: Words;
  /** The first stands out. */
  numbers: readonly TileNumber[];
  /** The tile's last line. */
  fact: Words | null;
  /** A second column of the words, beside the name and beside the line; only a poster draws it.
   * `result`: drawn as a letter after `top`'s score (T183). */
  side?: { top: Words | null; foot: Words | null; result?: ResultName | null };
};

/** The parts of a line, a dot between each two. */
export const dotted = (parts: readonly Words[]): Words =>
  parts.flatMap((part, at) => (at === 0 ? part : [" · ", ...part]));
