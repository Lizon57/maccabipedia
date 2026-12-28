import type { Metadata } from "next";
import { headers } from "next/headers";
import { NotFoundCard } from "@/components/ui/waiting/not-found-card";
import { ApiError, getMenu } from "@/lib/api/client";
import { UNAVAILABLE_HEADER } from "@/lib/api/gate";
import { type LatestSeasons, latestSeasonsOf, NO_SEASONS, wayOnLinks } from "@/lib/nav";

// The same words as `NOT_FOUND_TITLE`: a client file's values cannot be read on the server.
export const metadata: Metadata = { title: "העמוד לא נמצא" };

/** Each sport's seasons from the menu's answer (kept, so it works with the API down); none when
 * it cannot be had. The layout logs a failed menu, so this says nothing. The 503 page asks the API
 * for nothing (`layout.tsx`). */
async function latestSeasons(): Promise<LatestSeasons> {
  if ((await headers()).has(UNAVAILABLE_HEADER)) return NO_SEASONS;
  try {
    return latestSeasonsOf(await getMenu());
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return NO_SEASONS;
  }
}

export default async function NotFound() {
  return <NotFoundCard links={wayOnLinks(await latestSeasons())} />;
}
