// A ticket's or season card's pictures (T181), by the wiki's page ID of the item's first file: the
// list is what `pnpm sync-wiki send` wrote. Every use of `pictures.json` on the site goes through here.
import "server-only";
import { collectibleUrl } from "../pictures";
import pictures from "./pictures.json";

/** The width of the small copy; a large picture no wider is its own small one. */
const SMALL_WIDTH = 640;

const STORED: Record<string, StoredPicture> = pictures;

export type Picture = { src: string; width: number; height: number };

export type StoredPicture = { file: string; width: number; height: number };

/** Both sizes of a file the sync holds; null with none, or with no address of pictures. */
export function bothSizes(
  stored: StoredPicture | undefined,
  urlOf: (file: string, small?: boolean) => string | null,
): { small: Picture; large: Picture } | null {
  if (stored === undefined) return null;
  const { file, width, height } = stored;
  const src = urlOf(file);
  if (src === null) return null;
  const large = { src, width, height };
  const smallSrc = width > SMALL_WIDTH ? urlOf(file, true) : null;
  if (smallSrc === null) return { small: large, large };
  const scaled = Math.round((height * SMALL_WIDTH) / width);
  return { small: { src: smallSrc, width: SMALL_WIDTH, height: scaled }, large };
}

/** Both sizes; null for a picture we do not hold, or with no address of pictures. */
export function collectiblePicture(pageId: number): { small: Picture; large: Picture } | null {
  return bothSizes(STORED[pageId], collectibleUrl);
}
