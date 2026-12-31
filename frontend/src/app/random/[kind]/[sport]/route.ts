import { ApiError, getPlayerList, getSongs } from "@/lib/api/client";
import { currentRequestId } from "@/lib/api/request-id";
import { knownPages, siteHealth } from "@/lib/api/site-state";
import type { Sport } from "@/lib/api/types";
import { parseRandomKind, pickOne, type RandomKind } from "@/lib/home/random";
import { cleanPath, log } from "@/lib/log";
import { parseSport } from "@/lib/params";
import { paths } from "@/lib/routes";

/** The address of one page of the kind and branch, another at each asking; null when there is none. */
async function randomPage(kind: RandomKind, sport: Sport): Promise<string | null> {
  const pick = <T>(items: Iterable<T>, path: (item: T) => string): string | null => {
    const item = pickOne([...items], Math.random());
    return item === null ? null : path(item);
  };
  // The list of pages has no branch for a person or a song.
  if (kind === "player") {
    return pick((await getPlayerList(sport)).players, ({ id }) => paths.player(id));
  }
  if (kind === "song") {
    const songs = (await getSongs()).songs.filter((song) => song.sport === sport);
    return pick(songs, ({ id }) => paths.song(id));
  }
  const pages = (await knownPages(await siteHealth()))?.sports.get(sport);
  if (pages === undefined) return null;
  if (kind === "season") return pick(pages.seasons, (slug) => paths.season(sport, slug));
  if (kind === "game") return pick(pages.games, (id) => paths.game(sport, id));
  if (kind === "venue") return pick(pages.venues, (id) => paths.venue(sport, id));
  if (kind === "competition") {
    return pick(pages.competitions, (id) => paths.competition(sport, id));
  }
  return pick(pages.opponents, (id) => paths.opponent(sport, id));
}

/** A ball of the progress board (T158): sends the reader to a random page. With none to send to, or no
 * API, back to the board. Another address under `/random` is a 404 of the gate (`pageExists`). */
export async function GET(_request: Request, { params }: RouteContext<"/random/[kind]/[sport]">) {
  const given = await params;
  const kind = parseRandomKind(given.kind);
  const sport = parseSport(given.sport);
  let page: string | null = null;
  try {
    if (kind !== null && sport !== null) page = await randomPage(kind, sport);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    log(
      "warning",
      "random_failed",
      `random page failed: ${error.message} ${cleanPath(error.url)}`,
      {
        request_id: await currentRequestId(),
      },
    );
  }
  return new Response(null, {
    status: 307,
    headers: { Location: page ?? paths.home(), "Cache-Control": "no-store" },
  });
}
