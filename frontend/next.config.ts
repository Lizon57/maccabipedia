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

// The files of `public/` are kept by the browser for 30 days, then the old one is shown once while
// the new one is fetched (T76). Next sets `max-age=0` on them itself, so every visit asked again.
// Only a file at the root (`/logo.webp`) or one folder below `songs/`, `players/` or `titles/` (`/songs/banner/x.webp`,
// `/players/photos/x.webp`, `/titles/banner/x.webp`): a missing file whose address a page route matches (`/songs/x.webp`,
// `/players/x.png`) reaches that route's 404 page, which would keep the header. So a picture
// directly under one of those folders is not kept: pictures go in a subfolder.
// `/_next/` (a year already) and `/api/` never match. A changed
// picture needs a new file name. Production only: under `next dev` a changed picture would look
// old. Baked in at build.
const pictureCache = {
  source:
    "/:file((?:(?:songs|players|titles)/[^/]+/)?[^/]+\\.(?:svg|png|jpg|jpeg|webp|avif|gif|ico))",
  headers: [
    { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" },
  ],
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
  experimental: { useOffline: true },
};

export default nextConfig;
