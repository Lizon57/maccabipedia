import type { NextConfig } from "next";

// Same default as API_BASE_URL in src/lib/api/client.ts (the config loader keeps this file standalone).
const apiUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Browser calls to /api/* reach FastAPI through the Next server (D32).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
