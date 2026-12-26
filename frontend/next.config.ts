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

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
