// A ticket's or season card's pictures (T181), by the wiki's page ID of the item's first file: the
// list is what `pnpm sync-wiki send` wrote. Every use of `pictures.json` on the site goes through here.
import "server-only";
import { collectibleUrl } from "../pictures";
import pictures from "./pictures.json";

/** The width of the small copy; a large picture no wider is its own small one. */
const SMALL_WIDTH = 640;

const STORED: Record<string, { file: string; width: number; height: number }> = pictures;

export type Picture = { src: string; width: number; height: number };

/** Both sizes; null for a picture we do not hold, or with no address of pictures. */
export function collectiblePicture(pageId: number): { small: Picture; large: Picture } | null {
  const stored = STORED[pageId];
  if (stored === undefined) return null;
  const { file, width, height } = stored;
  const src = collectibleUrl(file);
  if (src === null) return null;
  const large = { src, width, height };
  const smallSrc = width > SMALL_WIDTH ? collectibleUrl(file, true) : null;
  if (smallSrc === null) return { small: large, large };
  const scaled = Math.round((height * SMALL_WIDTH) / width);
  return { small: { src: smallSrc, width: SMALL_WIDTH, height: scaled }, large };
}
