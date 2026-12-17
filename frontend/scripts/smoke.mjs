// End-to-end smoke check against running servers: the API (default :8000) and the web app (:3000).
// Usage: node scripts/smoke.mjs   (env: WEB_URL, API_URL)
const WEB = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const API = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

const SEASON_PATH = "/sports/basketball/seasons/1976-77";
const NOT_FOUND_PATHS = [
  "/sports/handball/seasons/1976-77",
  "/sports/basketball/seasons/2030-31",
  "/sports/basketball/seasons/1976-1977",
];

function fail(name, reason) {
  console.error(`FAIL ${name}: ${reason}`);
  process.exit(1);
}

async function get(name, url) {
  try {
    return await fetch(url, { cache: "no-store" });
  } catch (error) {
    return fail(name, `${url} unreachable (${error instanceof Error ? error.message : error})`);
  }
}

function pass(name) {
  console.log(`ok   ${name}`);
}

// 1. The /api rewrite reaches FastAPI.
{
  const name = "web /api/health (rewrite)";
  const response = await get(name, `${WEB}/api/health`);
  if (response.status !== 200) fail(name, `status ${response.status}`);
  const body = await response.json().catch(() => null);
  if (body?.status !== "ok") fail(name, `unexpected body ${JSON.stringify(body)}`);
  pass(name);
}

// 2. The season page lists the API's games, same IDs, same order.
{
  const name = `web ${SEASON_PATH} matches the API`;
  const apiResponse = await get(name, `${API}/api/sports/basketball/seasons/1976-77/games`);
  if (apiResponse.status !== 200) fail(name, `API status ${apiResponse.status}`);
  const apiIds = (await apiResponse.json()).games.map((game) => String(game.id));
  if (apiIds.length === 0) fail(name, "API returned no games");

  const page = await get(name, `${WEB}${SEASON_PATH}`);
  if (page.status !== 200) fail(name, `page status ${page.status}`);
  const type = page.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) fail(name, `content-type ${type}`);
  const html = await page.text();
  const pageIds = [...html.matchAll(/<tr[^>]*\sdata-game-id="(\d+)"/g)].map((m) => m[1]);
  if (pageIds.join(",") !== apiIds.join(",")) {
    fail(name, `page has ${pageIds.length} rows, API has ${apiIds.length}, or the order differs`);
  }
  pass(`${name} (${pageIds.length} games)`);
}

// 3. Bad sport, unknown season and a malformed slug all give 404.
for (const path of NOT_FOUND_PATHS) {
  const name = `web ${path} is 404`;
  const response = await get(name, `${WEB}${path}`);
  if (response.status !== 404) fail(name, `status ${response.status}`);
  pass(name);
}

console.log("smoke passed");
