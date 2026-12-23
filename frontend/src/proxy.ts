import { type NextRequest, NextResponse } from "next/server";
import { UNAVAILABLE_HEADER, UNAVAILABLE_PATH } from "@/lib/api/gate";
import { apiState } from "@/lib/api/health";

/**
 * The gate (T36): before every page, ask the API's `/api/health`. No good answer in 2 s, or
 * another contract than the one this site was built with, and the reader gets the Hebrew
 * "page not available" page with a real 503 (a rewrite to `/unavailable`, which a page itself
 * cannot answer), scripts on or off. Cost: one local health call per page view and per link
 * prefetch; T18 revisits it (a cached page should be served while the API is down).
 */
export async function proxy(request: NextRequest) {
  // Only this proxy may say the page is unavailable: drop whatever the client sent.
  const headers = new Headers(request.headers);
  headers.delete(UNAVAILABLE_HEADER);
  const state = await apiState();
  if (state === "ok") return NextResponse.next({ request: { headers } });
  headers.set(UNAVAILABLE_HEADER, state);
  return NextResponse.rewrite(new URL(UNAVAILABLE_PATH, request.url), {
    status: 503,
    headers: { "Retry-After": "60" },
    request: { headers },
  });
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
