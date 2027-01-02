// "Nothing changed": save the answers of a running API (and a sample of the pages), and compare
// two saves, around a change that must not change behaviour. Every address is asked, but for the
// full leaders of an opponent, a venue or a competition: every 12th one's, and never with the `name` query.
// Usage (repo root): pnpm same save <folder> [--html[=<file>]]
//                    pnpm same compare <folder> <folder>
//   `--html` also saves a sample of the web's pages; `=<file>` names them instead, a page a line
//   as `page-check.mjs` takes them (`home`, `players/12`).
//   env: API_URL (default http://127.0.0.1:8100), WEB_URL (default http://localhost:3100): our own
// The save folder must be new or empty. Exit code: 0 saved or the same, 1 something differs or a
// request failed, 2 wrong usage.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PAGES } from "../frontend/scripts/page-limits.mjs";
import { pagePath } from "../frontend/scripts/page-text.mjs";
import { pagesAtOnce, webUrl } from "../frontend/scripts/web-url.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AT_ONCE = 6;
/** Every full leaders list would be 30 answers an opponent or venue: every 12th has them asked. */
const LEADERS_EVERY = 12;
/** Pages of each kind in the `--html` sample: the site has about 11,000. */
const SAMPLE_SIZE = 20;
const SHOWN = 50;

/**
 * The game search has an address for every mix of filters: of a sport a few that cover them, and
 * each long list of choices. `competition`, `venue` and `coach` are not here: `/api/pages` names
 * no ID of theirs that the search takes (a venue's page ID is one, but is not asked).
 */
function searchPaths(base, block, filters) {
  const [club] = block.opponents;
  const [season] = block.seasons.slice(-1);
  const queries = [
    "",
    `?opponent=${club}&result=win`,
    `?season=${season}&official=all&sort=old&limit=60`,
    "?kind=league&place=home&margin=close",
    "?stage=final&sort=win",
    "?decade=1990&sort=loss&limit=300",
  ];
  const narrowed = `?opponent=${club}&official=all`;
  return [
    ...queries.map((query) => `${base}/games${query}`),
    ...filters.flatMap((name) =>
      ["", narrowed].map((query) => `${base}/games/choices/${name}${query}`),
    ),
  ];
}

/**
 * The path of every answer: what `/api/pages` names, and the lists behind the pages. `spec` is
 * `openapi.json`, for the leaders' kinds and statistics. `/api/health` is left out: it names the
 * data and the contract, not an answer.
 */
export function apiPaths(pages, spec) {
  const values = (template, name) =>
    spec.paths[template].get.parameters.find((param) => param.name === name).schema.enum;
  const leaders = "/api/sports/{sport}/players/leaders/{kind}/{stat}";
  const filters = values("/api/sports/{sport}/games/choices/{filter}", "filter");
  const boards = values(leaders, "kind").flatMap((kind) =>
    values(leaders, "stat").map((stat) => `${kind}/${stat}`),
  );
  const paths = ["pages", "sports", "titles", "songs", "library"].map((name) => `/api/${name}`);
  paths.push(...pages.songs.map((id) => `/api/songs/${id}`));
  paths.push(...(pages.library ?? []).map((id) => `/api/library/${id}`));
  paths.push(...pages.players.map((id) => `/api/players/${id}`));
  for (const id of pages.coaches ?? [])
    paths.push(`/api/coaches/${id}`, `/api/coaches/${id}/games`);
  for (const block of pages.sports) {
    const base = `/api/sports/${block.sport}`;
    paths.push(
      ...[
        "seasons",
        "tickets",
        "posters",
        "opponents",
        "venues",
        "competitions",
        "players",
        "players/squad",
        "players/leaders",
      ].map((p) => `${base}/${p}`),
      ...["players/titles", "players/titles/all"].map((p) => `${base}/${p}`),
      ...boards.map((board) => `${base}/players/leaders/${board}`),
      ...block.seasons.map((season) => `${base}/seasons/${season}`),
      ...block.games.map((id) => `${base}/games/${id}`),
      ...searchPaths(base, block, filters),
    );
    for (const kind of ["opponents", "venues", "competitions"]) {
      (block[kind] ?? []).forEach((id, index) => {
        paths.push(`${base}/${kind}/${id}`, `${base}/${kind}/${id}/games`);
        if (index % LEADERS_EVERY !== 0) return;
        paths.push(...boards.map((board) => `${base}/${kind}/${id}/leaders/${board}`));
      });
    }
  }
  return paths;
}

/** `count` of a list, spread evenly over it, its first and last among them. */
export function spread(list, count) {
  if (list.length <= count) return list;
  const step = (list.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => list[Math.round(i * step)]);
}

export function samplePages(pages) {
  const some = (list) => spread(list, SAMPLE_SIZE);
  const sample = [
    // The pages with no ID in their address, plain and as the speed check has them.
    ...PAGES.flatMap(({ path: address }) => [address.split("?")[0], address]).filter(
      (address) => !/\/\d/.test(address),
    ),
    "/games?sport=basketball&place=away&result=win",
    ...pages.sports.flatMap(({ sport, seasons, games, opponents, venues, competitions }) => [
      `/${sport}/titles`,
      ...some(seasons).map((season) => `/${sport}/seasons/${season}`),
      ...some(games).map((id) => `/${sport}/games/${id}`),
      ...some(opponents).map((id) => `/${sport}/opponents/${id}`),
      ...some(venues ?? []).map((id) => `/${sport}/venues/${id}`),
      ...some(competitions ?? []).map((id) => `/${sport}/competitions/${id}`),
    ]),
    ...some(pages.players).map((id) => `/players/${id}`),
    ...some(pages.coaches ?? []).map((id) => `/coaches/${id}`),
    ...some(pages.songs).map((id) => `/songs/${id}`),
    ...some(pages.library ?? []).map((id) => `/library/${id}`),
  ];
  return [...new Set(sample)];
}

/**
 * A page's HTML without what a build or one render changes. The markup: no scripts, preloads or
 * built files' names, a tag a line, and the title, `meta` and `link` tags last in a fixed order
 * (Next streams them where they are ready). The data Next sends beside it (a client component's
 * props may be nowhere else): its rows without their numbers and in a fixed order, since both
 * follow the order in which the server finished them. Not seen: two props that swap the rows they
 * refer to, unless the markup shows it.
 */
export function stripPage(html) {
  const pushed = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)];
  const data = pushed.map((match) => JSON.parse(match[1])).join("");
  const build = data.match(/"b":"([^"]+)"/)?.[1];
  const stable = (text) =>
    (build ? text.replaceAll(build, "*") : text).replace(/\/_next\/static\/[^"'\s\\)]+/g, "*");
  const head = [];
  const markup = stable(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""))
    .replace(/<link rel="(?:preload|stylesheet)"[^>]*>/g, "")
    // Between two texts, or not: it depends on where the server cut the page.
    .replace(/<!-- -->/g, "")
    .replace(/<title>[^<]*<\/title>|<(?:meta|link) [^>]*>/g, (tag) => {
      head.push(tag);
      return "";
    })
    .replace(/>/g, ">\n");
  const rows = data
    .split("\n")
    // Which module and which built file to load, and what to preload: no content.
    .filter((row) => row !== "" && !/^[0-9a-f]*:(?:I\[|HL\[|"\/_next\/)/.test(row))
    .map((row) => stable(row.replace(/^[0-9a-f]+:/, "")))
    // A reference to another row, or into one: `$L1a`, `$29:props:children`.
    .map((row) => row.replace(/"\$[L@]?[0-9a-f]+(?=[":])/g, '"$*'))
    .sort();
  return `${markup}\n${head.sort().join("\n")}\n${rows.join("\n")}\n`;
}

/** The first place two parsed answers differ, as `field: before -> after`, or null. */
export function firstDifference(before, after, at = "") {
  if (Object.is(before, after)) return null;
  const nested = (value) => value !== null && typeof value === "object";
  if (nested(before) && nested(after) && Array.isArray(before) === Array.isArray(after)) {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const name = Array.isArray(before) ? `${at}[${key}]` : at ? `${at}.${key}` : key;
      const found = firstDifference(before[key], after[key], name);
      if (found) return found;
    }
    return null;
  }
  const show = (value) => (value === undefined ? "absent" : JSON.stringify(value).slice(0, 80));
  return `${at || "the answer"}: ${show(before)} -> ${show(after)}`;
}

function firstLine(before, after) {
  const [a, b] = [before.split("\n"), after.split("\n")];
  const at = a.findIndex((line, i) => line !== b[i]);
  const i = at === -1 ? a.length : at;
  const show = (line) => (line === undefined ? "absent" : line.slice(0, 120));
  return `line ${i + 1}: ${show(a[i])} -> ${show(b[i])}`;
}

/**
 * Ask for every entry `{path, url}` and write the answers into `folder`: one file each, and
 * `index.json` with each path's status, hash and file.
 */
export async function save(folder, entries, atOnce = AT_ONCE) {
  if (existsSync(folder) && readdirSync(folder).length > 0) {
    throw new Error(`${folder} is not empty: name a new folder`);
  }
  mkdirSync(path.join(folder, "files"), { recursive: true });
  const index = {};
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        const response = await fetch(entry.url, { cache: "no-store" });
        const text = await response.text();
        const html = (response.headers.get("content-type") ?? "").includes("text/html");
        const body = html ? stripPage(text) : text;
        const file = `${encodeURIComponent(entry.path)}.${html ? "txt" : "json"}`;
        writeFileSync(path.join(folder, "files", file), body);
        const hash = createHash("sha256").update(body).digest("hex");
        index[entry.path] = { status: response.status, hash, file };
      }
    }),
  );
  writeFileSync(path.join(folder, "index.json"), JSON.stringify(index, null, 1));
  return index;
}

/** The pages a `--html=<file>` names. Throws when it names none, or a line is no page. */
export function namedPages(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const named = lines.map((line) => line.trim()).filter((line) => line !== "");
  if (named.length === 0) throw new Error("the --html file names no page");
  return [...new Set(named.map(pagePath))];
}

/**
 * The saved answers that failed, as `path  status`: two saves of the same failure would compare as
 * "the same". Only a leaders' list may be a 404: not every sport has every statistic.
 */
export function failures(index) {
  return Object.entries(index)
    .filter(([key, { status }]) => status !== 200 && !(status === 404 && key.includes("/leaders/")))
    .map(([key, { status }]) => `${key}  ${status}`)
    .sort();
}

/** `{same, differ: [[path, why]], missing, added}` of two saves. */
export function compare(before, after) {
  const read = (folder) => JSON.parse(readFileSync(path.join(folder, "index.json"), "utf8"));
  const [a, b] = [read(before), read(after)];
  const result = { same: 0, differ: [], missing: [], added: [] };
  result.added = Object.keys(b).filter((key) => !(key in a));
  for (const [key, one] of Object.entries(a)) {
    const two = b[key];
    if (!two) result.missing.push(key);
    else if (one.status === two.status && one.hash === two.hash) result.same += 1;
    else if (one.status !== two.status) {
      result.differ.push([key, `status ${one.status} -> ${two.status}`]);
    } else {
      const body = (folder, entry) => readFileSync(path.join(folder, "files", entry.file), "utf8");
      const [old, now] = [body(before, one), body(after, two)];
      const why = one.file.endsWith(".json")
        ? (firstDifference(JSON.parse(old), JSON.parse(now)) ??
          "the same values in other bytes (order or spacing)")
        : firstLine(old, now);
      result.differ.push([key, why]);
    }
  }
  return result;
}

/** The report's lines; the first is the counts. */
export function reportLines({ same, differ, missing, added }) {
  const lines = [
    `${same} the same, ${differ.length} differ, ${missing.length} missing, ${added.length} new`,
  ];
  const list = (title, items) => {
    if (items.length === 0) return;
    lines.push(`${title}:`, ...items.slice(0, SHOWN).map((item) => `  ${item}`));
    if (items.length > SHOWN) lines.push(`  and ${items.length - SHOWN} more`);
  };
  const sorted = [...differ].sort(([a], [b]) => a.localeCompare(b));
  list(
    "differ",
    sorted.map(([key, why]) => `${key}  ${why}`),
  );
  list("missing", [...missing].sort());
  list("new", [...added].sort());
  return lines;
}

async function entriesOf(html) {
  const api = (process.env.API_URL ?? "http://127.0.0.1:8100").replace(/\/$/, "");
  const web = webUrl().replace(/\/$/, "");
  const response = await fetch(`${api}/api/pages`);
  if (!response.ok) throw new Error(`${api}/api/pages answers ${response.status}`);
  const pages = await response.json();
  const spec = JSON.parse(readFileSync(path.join(REPO_ROOT, "backend", "openapi.json"), "utf8"));
  const entries = apiPaths(pages, spec).map((key) => ({ path: key, url: `${api}${key}` }));
  if (html !== undefined) {
    const named = html === "" ? samplePages(pages) : namedPages(readFileSync(html, "utf8"));
    entries.push(...named.map((key) => ({ path: key, url: `${web}${key}` })));
  }
  return entries;
}

export async function main(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const [command, ...rest] = args;
  const folders = rest.filter((arg) => !arg.startsWith("--"));
  const options = rest.filter((arg) => arg.startsWith("--"));
  // pnpm runs this in the repo root: a relative folder is meant from where the caller stood.
  const from = (folder) => path.resolve(process.env.INIT_CWD ?? process.cwd(), folder);
  const html = options[0]?.match(/^--html(?:=(.+))?$/);
  const saving = command === "save" && folders.length === 1 && options.length === (html ? 1 : 0);
  const comparing = command === "compare" && folders.length === 2 && options.length === 0;
  if (!saving && !comparing) {
    console.error(
      "Usage: pnpm same save <folder> [--html[=<file>]] | pnpm same compare <folder> <folder>",
    );
    return 2;
  }
  try {
    if (comparing) {
      const result = compare(from(folders[0]), from(folders[1]));
      console.log(reportLines(result).join("\n"));
      return result.differ.length + result.missing.length + result.added.length > 0 ? 1 : 0;
    }
    const started = Date.now();
    const entries = await entriesOf(html ? (html[1] ? from(html[1]) : "") : undefined);
    const index = await save(
      from(folders[0]),
      entries,
      html ? pagesAtOnce(webUrl(), AT_ONCE) : AT_ONCE,
    );
    console.log(
      `saved ${Object.keys(index).length} answers in ${Math.round((Date.now() - started) / 1000)} s`,
    );
    const failed = failures(index);
    if (failed.length === 0) return 0;
    console.error(`${failed.length} failed, so this save proves nothing about them:`);
    for (const line of failed.slice(0, SHOWN)) console.error(`  ${line}`);
    if (failed.length > SHOWN) console.error(`  and ${failed.length - SHOWN} more`);
    return 1;
  } catch (error) {
    console.error(error.cause ? `${error.message}: ${error.cause.message}` : error.message);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
