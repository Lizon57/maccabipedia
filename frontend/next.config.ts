import type { NextConfig } from "next";

// The API server; /api/* on the Next server is rewritten there.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";

// Sent once, by this server only (T52). The referrer policy must keep the origin for cross-origin
// requests: YouTube's player refuses a video without one. `Permissions-Policy` names only what
// the site never uses: not autoplay, encrypted-media, picture-in-picture or fullscreen, which the
// video frame is given, and not browsing-topics, which some browsers log an error for.
// Not for `/api/*`: Next drops `headers()` on a rewrite to another server; the API sends its own
// `nosniff` (`mp-api serve`).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// The pictures at the root of `public/` (`/maccabipedia-logo.webp`) are kept by the browser for 30 days,
// then the old one is shown once while the new one is fetched (T76). Next sets `max-age=0` on them
// itself, so every visit asked again. All other pictures come from outside storage (`lib/pictures.ts`,
// T53). Root only: a missing file below a page's folder reaches that route's 404 page, which would keep
// the header. A changed picture needs a new file name. Production only: under `next dev` a changed
// picture would look old. Baked in at build.
const pictureCache = {
  source: "/:file([^/]+\\.(?:svg|png|jpg|jpeg|webp|avif|gif|ico))",
  headers: [
    { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" },
  ],
};

// A server beside the owner's builds in a folder of its own, named by the dev loop (T107, T167:
// `.next-sample` with `tsconfig.sample.json`). Its `tsconfig` extends ours: Next rewrites one that
// does not name its build folder, and leaves one that extends another alone.
const ownFolder = /^\.next-(\w+)$/.exec(process.env.NEXT_BUILD_FOLDER ?? "");

const nextConfig: NextConfig = {
  ...(ownFolder && {
    distDir: ownFolder[0],
    typescript: { tsconfigPath: `tsconfig.${ownFolder[1]}.json` },
  }),
  poweredByHeader: false,
  // Its badge covered the toast on a phone (T168); errors still show.
  devIndicators: false,
  async headers() {
    const everything = { source: "/:path*", headers: securityHeaders };
    return process.env.NODE_ENV === "production" ? [everything, pictureCache] : [everything];
  },
  // Browser calls to /api/* reach FastAPI through the Next server (D32).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
  // A lost connection keeps the move and repeats it when the connection is back, instead of the
  // browser's own error page, and `useOffline()` tells the loaders to show the card (T61).
  // CSS is grouped by a cost graph over all routes (T13): under the default, a new page's import
  // order merged every page's styles into what all pages load. A higher `requestCost` means fewer
  // files and more unused CSS in each. Experimental: look at it at each Next upgrade
  // (`cssChunking.md` in Next's docs) and compare pictures of the built pages.
  // 13500 since 2027-01-02, as before T183: at 10000 the filters of T200 split the styles into
  // more files and the song page passed its requests. Measured on the speed check's 34 pages:
  // 98 requests fewer in all and 34 KB less. At 12500 the basketball cabinet stays over its KB;
  // at 15000 the titles page passes its cap of scripts and styles (`scripts/page-weight.mjs`),
  // at 17500 three more kinds of page do. The speed check holds each page's requests.
  experimental: { useOffline: true, cssChunking: { type: "graph", requestCost: 13500 } },
};

export default nextConfig;
