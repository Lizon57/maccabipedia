import type { NextConfig } from "next";

// The API server; /api/* on the Next server is rewritten there.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Browser calls to /api/* reach FastAPI through the Next server (D32).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
