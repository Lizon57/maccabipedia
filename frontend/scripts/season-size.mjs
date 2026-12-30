// The season-size check (T84): fetches every season page of the site (no browser), gzips its HTML
// and fails a page over HTML_KB. Every season, not a guess at the heaviest, so a new export or a
// new season is covered with no edit. Started by `pnpm dev --then season-size` (by hand after
// `mp-data build`), at the end of the full speed check, and by the season-size workflow on a data push.
// Usage: node scripts/season-size.mjs        env: WEB_URL (default the built site,
// http://localhost:3300, which `pnpm dev --low-memory` keeps up)
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { HTML_KB } from "./page-limits.mjs";
import { BUILT_WEB, notMeasurable, webUrl } from "./web-url.mjs";

/** Pages fetched at once: the server renders each, so more is not faster. */
const AT_ONCE = 4;
/** Heaviest pages named per sport. */
const TOP = 3;

async function getJson(web, path, fetchImpl) {
  const response = await fetchImpl(new URL(path, web).href);
  if (response.status !== 200) throw new Error(`${path}: status ${response.status}`);
  return await response.json();
}

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;

/** Runs `job` over `items`, `AT_ONCE` at a time, results in the order of `items`. */
async function inParallel(items, job) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(AT_ONCE, items.length) }, async () => {
      for (let index = next++; index < items.length; index = next++) {
        results[index] = await job(items[index]);
      }
    }),
  );
  return results;
}

/**
 * Measures every season page. Returns `{ code, lines }`: code 1 for a page over `limitKb`, a status other
 * than 200, a failed request or an empty list of seasons; 0 otherwise. `fetchImpl` is for the tests.
 */
export async function seasonSize({ web, limitKb = HTML_KB, fetchImpl = fetch }) {
  const pages = [];
  const lines = [];
  let failed = false;
  const sports = await getJson(web, "/api/sports", fetchImpl);
  for (const { sport } of sports) {
    const seasons = await getJson(
      web,
      `/api/sports/${encodeURIComponent(sport)}/seasons`,
      fetchImpl,
    );
    if (seasons.length === 0) {
      failed = true;
      lines.push(`FAIL ${sport}: no seasons`);
    }
    for (const { season } of seasons) {
      pages.push({ sport, path: `/${sport}/seasons/${encodeURIComponent(season.slug)}` });
    }
  }
  if (pages.length === 0) return { code: 1, lines: [...lines, "FAIL no season pages found"] };

  const measured = await inParallel(pages, async (page) => {
    try {
      const response = await fetchImpl(new URL(page.path, web).href);
      if (response.status !== 200) return { ...page, error: `status ${response.status}` };
      return { ...page, bytes: gzipSync(Buffer.from(await response.text(), "utf8")).length };
    } catch (error) {
      return { ...page, error: error instanceof Error ? error.message : String(error) };
    }
  });

  for (const sport of new Set(pages.map((page) => page.sport))) {
    const heaviest = measured
      .filter((page) => page.sport === sport && page.error === undefined)
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, TOP);
    lines.push(
      `heaviest ${sport}: ${heaviest.map((p) => `${p.path} ${kb(p.bytes)} KB`).join(", ")}`,
    );
  }
  for (const page of measured) {
    if (page.error !== undefined) {
      failed = true;
      lines.push(`FAIL ${page.path}  ${page.error}`);
    } else if (page.bytes > limitKb * 1024) {
      failed = true;
      lines.push(`FAIL ${page.path}  html ${page.bytes} bytes gzipped, over ${limitKb * 1024}`);
    }
  }
  lines.push(
    `${failed ? "FAIL" : "ok"}  ${measured.length} season pages, limit ${limitKb} KB gzipped (${web})`,
  );
  return { code: failed ? 1 : 0, lines };
}

/** Prints the result; the exit code. */
export async function runSeasonSize(web) {
  const started = Date.now();
  let result;
  try {
    result = await seasonSize({ web });
  } catch (error) {
    result = { code: 1, lines: [`FAIL ${error instanceof Error ? error.message : error}`] };
  }
  for (const line of result.lines) console.log(line);
  console.log(`season-size took ${Math.round((Date.now() - started) / 1000)} s`);
  return result.code;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const web = webUrl(process.env, BUILT_WEB);
  const refused = await notMeasurable(web);
  if (refused) console.error(refused);
  process.exitCode = refused ? 2 : await runSeasonSize(web);
}
