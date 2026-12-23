// Where the API server is. Its own file, without `server-only`, because the proxy (the gate)
// reads it too. next.config.ts repeats this default for the /api rewrite.
export const API_BASE_URL = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";
