import type { Metadata } from "next";
import { headers } from "next/headers";
import { NotFoundCard } from "@/components/ui/waiting/not-found-card";
import { ApiError, getMenu } from "@/lib/api/client";
import { UNAVAILABLE_HEADER } from "@/lib/api/gate";
import { currentRequestId } from "@/lib/api/request-id";
import { cleanPath, log } from "@/lib/log";
import { type LatestSeasons, latestSeasonsOf, NO_SEASONS, wayOnLinks } from "@/lib/nav";

// The same words as `NOT_FOUND_TITLE`: a client file's values cannot be read on the server.
export const metadata: Metadata = { title: "העמוד לא נמצא" };

/** Each sport's seasons (a kept answer, so it works with the API down); none when it cannot be had:
 * the page is whole without them. The 503 page asks the API for nothing (it has the site's shell only). */
async function latestSeasons(): Promise<LatestSeasons> {
  if ((await headers()).has(UNAVAILABLE_HEADER)) return NO_SEASONS;
  try {
    return latestSeasonsOf(await getMenu());
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    // The API path and the start of its body say what went wrong (T62); never the query.
    log(
      "warning",
      "menu_failed",
      `menu failed: ${error.message} ${cleanPath(error.url)} ${error.bodyStart.slice(0, 200)}`,
      { request_id: await currentRequestId() },
    );
    return NO_SEASONS;
  }
}

export default async function NotFound() {
  return <NotFoundCard links={wayOnLinks(await latestSeasons())} />;
}
