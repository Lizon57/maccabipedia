// The game's tickets, posters, programmes and scarves (T182), as its page shows them.
import type { GameDetail } from "../api/types";
import { NAMES } from "../collectibles/names";
import { collectiblePicture, type Picture } from "../collectibles/picture";
import { pictureKey, type ViewerLists } from "../picture-viewer/types";
import type { Words } from "../tile";

type Item = GameDetail["items"][number];

const SEVERAL = "מזכרות מהמשחק";
const TWO_TICKETS = "כרטיסי המשחק";

/** The tallest a picture stands in a row, in px. */
const ROW_HEIGHT = 220;

export type Keepsake = {
  name: string;
  /** The link's words: the picture itself says nothing to a screen reader. */
  label: string;
  small: Picture;
  /** The large file, which a press opens. */
  href: string;
  /** The viewer's picture a press opens (`data-picture`). */
  view: string;
  /** Width over height. */
  ratio: number;
};

export type KeepsakesModel = {
  title: string;
  /** Each picture's name stands under it: not where the title says it. */
  named: boolean;
  items: Keepsake[];
  /** The one height of the row: no picture is drawn larger than it is. */
  rowHeight: number;
  /** The same pictures for the viewer. */
  viewer: ViewerLists;
};

/** The game's words under a picture in the viewer. */
export type GameWords = { heading: Words; line: Words };

function titleOf(kinds: readonly Item["kind"][]): string {
  const [first] = kinds;
  if (first !== undefined && kinds.length === 1) return NAMES[first];
  return kinds.every((kind) => kind === "ticket") ? TWO_TICKETS : SEVERAL;
}

/** Null when nothing can be drawn: an item whose picture we do not hold is left out. */
export function buildKeepsakes(items: readonly Item[], game: GameWords): KeepsakesModel | null {
  const held = items.flatMap(({ kind, wiki_page_id }) => {
    const picture = collectiblePicture(wiki_page_id);
    return picture === null ? [] : [{ kind, ...picture }];
  });
  if (held.length === 0) return null;
  const title = titleOf(held.map((item) => item.kind));
  return {
    title,
    named: title === SEVERAL,
    items: held.map(({ kind, small, large }, at) => ({
      view: pictureKey("game", at),
      name: NAMES[kind],
      label: `${NAMES[kind]}: לתמונה הגדולה`,
      small,
      href: large.src,
      ratio: large.width / large.height,
    })),
    rowHeight: Math.min(ROW_HEIGHT, ...held.map((item) => item.large.height)),
    viewer: {
      game: {
        partial: held.length < items.length,
        // The reader is on the game's page: no button.
        pictures: held.map(({ kind, small, large }) => ({
          title: NAMES[kind],
          ...game,
          href: null,
          small: small.src === large.src ? null : small.src,
          large,
        })),
      },
    },
  };
}
