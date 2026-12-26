import { type NextRequest, NextResponse } from "next/server";
import {
  NOT_FOUND_HEADER,
  NOT_FOUND_PATH,
  PROBE_HEADER,
  STATE_HEADER,
  UNAVAILABLE_HEADER,
  UNAVAILABLE_PATH,
  VERSION_HEADER,
} from "@/lib/api/gate";
import { isRequestId, REQUEST_ID_HEADER } from "@/lib/api/request-id";
import { knownPages, probeToken, siteHealth } from "@/lib/api/site-state";
import { pageExists } from "@/lib/page-exists";

/** How long the gate waits for the web server's own answer while the API is not good. */
const PROBE_TIMEOUT_MS = 5000;

/**
 * The gate (T36, T18): before every page, ask `siteHealth()` (`/api/health`, remembered for 1 s)
 * and tell the page what it learned, in request headers.
 *
 * - An address that is no page (a malformed ID, or the data has none) is a 404 with the whole
 *   site around it: a rewrite to an address no route has.
 * - The API good: the page, which uses its kept answers while they are current.
 * - The API down, hung or on another contract: the page too, when every answer it needs is
 *   kept, and then 200. Otherwise the Hebrew "page not available" page with a real 503 (a
 *   rewrite to `/unavailable`, which a page itself cannot answer), scripts on or off.
 *
 * `next dev` keeps nothing (an edited rule must show), so there the API down is always the 503.
 */
export async function proxy(request: NextRequest) {
  // Only this proxy may say what the API's state is: drop whatever the client sent.
  // Any request that carries the marker starts no asking of its own (it is, or pretends to be,
  // the gate's own): at worst a reader who forges it gets a page that fails.
  const probing = request.headers.has(PROBE_HEADER);
  // The ID: a reader's own is dropped; only the gate's own try (the real token) keeps its ID.
  const incoming = request.headers.get(REQUEST_ID_HEADER);
  const gatesOwn = request.headers.get(PROBE_HEADER) === probeToken() && isRequestId(incoming);
  const requestId = gatesOwn ? incoming : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set(REQUEST_ID_HEADER, requestId);
  const answer = { [REQUEST_ID_HEADER]: requestId };
  for (const name of [
    UNAVAILABLE_HEADER,
    STATE_HEADER,
    VERSION_HEADER,
    PROBE_HEADER,
    NOT_FOUND_HEADER,
  ]) {
    headers.delete(name);
  }
  const health = await siteHealth();
  headers.set(STATE_HEADER, health.state);
  if (health.state === "ok" && health.version !== null) headers.set(VERSION_HEADER, health.version);

  const pages = await knownPages(health);
  if (!pageExists(request.nextUrl.pathname, pages)) {
    headers.set(NOT_FOUND_HEADER, "1");
    return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), {
      status: 404,
      headers: answer,
      request: { headers },
    });
  }
  if (health.state === "ok") return NextResponse.next({ headers: answer, request: { headers } });
  if (
    process.env.NODE_ENV !== "development" &&
    (probing || (await pageAnswers(request, pages !== null, requestId)))
  ) {
    return NextResponse.next({ headers: answer, request: { headers } });
  }
  headers.delete(STATE_HEADER);
  headers.set(UNAVAILABLE_HEADER, health.state);
  return NextResponse.rewrite(new URL(UNAVAILABLE_PATH, request.url), {
    status: 503,
    headers: { ...answer, "Retry-After": "60" },
    request: { headers },
  });
}

/** Whether this web server can draw the page now: it asks itself for it, as plain HTML, with the
 * secret of the gate (a request that carries the marker starts no second asking). The gate
 * cannot see what a page holds: a page whose answers are not kept fails with a status of 500,
 * and one that is not found with a 404. */
async function pageAnswers(
  request: NextRequest,
  listKnown: boolean,
  requestId: string,
): Promise<boolean> {
  const own = new URL(request.nextUrl.pathname, `http://127.0.0.1:${process.env.PORT ?? 3000}`);
  own.search = ownSearch(request.nextUrl.searchParams);
  const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(own, {
      cache: "no-store",
      headers: {
        Accept: "text/html",
        [PROBE_HEADER]: probeToken(),
        [REQUEST_ID_HEADER]: requestId,
      },
      redirect: "manual",
      signal,
    });
    await response.arrayBuffer();
    // With the list known, a 404 is the full 404 of an address with no route (a page that is in
    // the list never ends in `notFound()`: with the API not good it fails with 500 or is drawn).
    // With no list, a 404 can be a page's own `notFound()`, Next's blank shell: it cannot answer.
    return response.status < 500 && (listKnown || response.status !== 404);
  } catch {
    return false;
  }
}

/** The query without Next's own `_rsc` marker: the asking is for the page, not its payload. */
function ownSearch(params: URLSearchParams): string {
  const own = new URLSearchParams(params);
  own.delete("_rsc");
  const text = own.toString();
  return text === "" ? "" : `?${text}`;
}

// Pages only: not the API (its rewrite), Next's own files, nor a static file. A static file is
// a last segment that ends in one of the extensions that `public/` and Next's metadata files
// (favicon, icons, manifest, robots, sitemap) really serve. Any other dot (`/nope.html`,
// `/football/seasons/1976-77.x`, a future `/a.b/c`) is a page address, so it gets the 503 too.
export const config = {
  matcher: [
    "/((?!api/|_next/|.*\\.(?:svg|png|jpe?g|gif|webp|avif|ico|css|js|map|txt|xml|webmanifest|woff2?)$).*)",
  ],
};
