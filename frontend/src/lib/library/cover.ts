// A book's or film's cover (T194), by the item's page ID on the wiki: the list is what
// `pnpm sync-wiki send` wrote. Every use of `covers.json` on the site goes through here.
import "server-only";
import { bothSizes, type StoredPicture } from "../collectibles/picture";
import { libraryCoverUrl } from "../pictures";
import covers from "./covers.json";
import type { Cover } from "./words";

const STORED: Record<string, StoredPicture> = covers;

/** What a square tile keeps of a tall cover: one place for all (the owner; T195 gives each its own). */
const POSITION = "50% 20%";

/** Both sizes; null for a cover we do not hold, or with no address of pictures. */
export function libraryCover(pageId: number): Cover | null {
  const sizes = bothSizes(STORED[pageId], libraryCoverUrl);
  return sizes === null ? null : { ...sizes, position: POSITION };
}
