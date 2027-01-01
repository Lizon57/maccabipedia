// What the picture viewer shows (T186), whatever the page: each page's model fills it. Pure.
import type { Picture } from "@/lib/collectibles/picture";
import type { Words } from "@/lib/tile";

export type ViewerPicture = {
  /** The window's bar: what the picture is of. */
  title: string;
  /** Under the picture; neither says the title again. */
  heading: Words;
  line: Words;
  /** The game's page, for the button; null with no game, and on that page. */
  href: string | null;
  /** The small copy, shown until the large one is in; null: there is none. */
  small: string | null;
  large: Picture;
};

export type ViewerList = {
  /** The page does not hold all of the list: not all shown, or a picture we do not have. */
  partial: boolean;
  pictures: ViewerPicture[];
};

/** By the shelf's key, `results`, or `game`. */
export type ViewerLists = Record<string, ViewerList>;

/** What a link's `data-picture` says: the picture it opens. */
export const pictureKey = (list: string, at: number) => `${list}:${at}`;
