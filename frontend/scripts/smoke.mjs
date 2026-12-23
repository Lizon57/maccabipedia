// End-to-end smoke check against the running web app (:3000) and, through its /api rewrite, the API.
// Usage: node scripts/smoke.mjs   (env: WEB_URL)
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, describe, expectedIdentity, probeHealth } from "./health.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const WEB = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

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

// 1. The /api rewrite reaches an API that serves this checkout's data and contract (D85).
{
  const name = "web /api/health";
  const probe = await probeHealth(WEB, 5000);
  if (!probe.ok) fail(name, `${WEB}: ${probe.reason}`);
  const verdict = classify(probe, expectedIdentity(REPO_ROOT));
  if (verdict.kind !== "current") {
    fail(name, `the API behind ${WEB} serves other data than this checkout (${describe(verdict)})`);
  }
  pass(name);
}

// 2. The shell: home and an unknown URL each carry the same frame.
const SHELL_MARKS = [
  'class="skip-link"',
  "<header",
  'aria-label="מכביפדיה, לעמוד הראשי"',
  'aria-label="תפריט ראשי"',
  "/maccabi-symbol.svg",
  'id="main-content"',
];
for (const [path, status, text] of [
  ["/", 200, null],
  ["/nope", 404, "הדף לא נמצא"],
]) {
  const name = `web ${path} has the shell`;
  const response = await get(name, `${WEB}${path}`);
  if (response.status !== status) fail(name, `status ${response.status}, expected ${status}`);
  const html = await response.text();
  for (const mark of SHELL_MARKS) {
    if (!html.includes(mark)) fail(name, `missing ${mark}`);
  }
  if (text !== null && !html.includes(text)) fail(name, `missing "${text}"`);
  if (html.includes('href="#"')) fail(name, 'has href="#"');
  pass(name);
}

// 3. The game page: a football game from the API, through the rewrite.
{
  const name = "web /football/games/<id>";
  const listResponse = await get(name, `${WEB}/api/sports/football/seasons/1976-77/games`);
  if (listResponse.status !== 200) fail(name, `season list status ${listResponse.status}`);
  const list = await listResponse.json().catch(() => null);
  const id = list?.games?.[0]?.id;
  if (!Number.isInteger(id)) fail(name, "no game ID in the season list");

  const detailResponse = await get(name, `${WEB}/api/sports/football/games/${id}`);
  if (detailResponse.status !== 200) fail(name, `game status ${detailResponse.status}`);
  const detail = await detailResponse.json().catch(() => null);
  const nextId = detail?.next?.id;
  if (!Number.isInteger(nextId)) fail(name, "the game has no next game to link to");

  const response = await get(name, `${WEB}/football/games/${id}`);
  if (response.status !== 200) fail(name, `status ${response.status}`);
  const html = await response.text();
  for (const mark of [...SHELL_MARKS, "aria-labelledby=", "נתיב ניווט", "משחקים סמוכים"]) {
    if (!html.includes(mark)) fail(name, `missing ${mark}`);
  }
  if (!html.includes(`href="/football/games/${nextId}"`)) fail(name, "no link to the next game");
  if (!html.includes('href="/football/seasons/1976-77"')) fail(name, "no link to its season");
  if (html.includes('href="#"')) fail(name, 'has href="#"');
  pass(name);

  // 4. Not found: another sport's game, a malformed ID, an unknown ID.
  for (const path of [
    `/basketball/games/${id}`,
    "/football/games/abc",
    "/football/games/999999999",
  ]) {
    const notFoundName = `web ${path} is 404`;
    const notFoundResponse = await get(notFoundName, `${WEB}${path}`);
    if (notFoundResponse.status !== 404) fail(notFoundName, `status ${notFoundResponse.status}`);
    pass(notFoundName);
  }
}

// 5. The season page: hero, shelf, neighbours and the games list, through the API.
{
  const name = "web /football/seasons/1976-77";
  const response = await get(name, `${WEB}/football/seasons/1976-77`);
  if (response.status !== 200) fail(name, `status ${response.status}`);
  const html = await response.text();
  for (const mark of [
    ...SHELL_MARKS,
    "עונת 1976/77",
    "עונות סמוכות",
    'href="/football/seasons/1993-94"',
    "הישגי העונה",
    "35 משחקים רשמיים",
  ]) {
    if (!html.includes(mark)) fail(name, `missing ${mark}`);
  }
  // The games list (T31): its title bar, a heading per competition and a card linking the game.
  const listResponse = await get(name, `${WEB}/api/sports/football/seasons/1976-77/games`);
  const list = await listResponse.json().catch(() => null);
  const listed = list?.games?.find((game) => game.competition?.official);
  if (!listed) fail(name, "no official game in the season list");
  for (const mark of [
    'id="games-heading"',
    `id="games-competition-${listed.competition.id}"`,
    `href="/football/games/${listed.id}"`,
  ]) {
    if (!html.includes(mark)) fail(name, `missing ${mark}`);
  }
  // The title badge (T35): 1976/77 won the league and the cup, so its list has two marked games
  // and the page carries both sets of words, the cup's in a hidden tab panel too.
  const titled = list?.games?.filter((game) => game.title) ?? [];
  if (titled.length !== 2) fail(name, `${titled.length} title games in the list, expected 2`);
  for (const mark of ["זכייה באליפות", "זכייה בתואר"]) {
    if (!html.includes(mark)) fail(name, `missing the title mark ${mark}`);
  }
  if (html.includes('href="#"')) fail(name, 'has href="#"');
  pass(name);

  // Unofficial entries and games stay off the page: 1993/94 won the Leibowitz cup, which is
  // not official (no card, no games, no title).
  const unofficialName = "web /football/seasons/1993-94 (no unofficial)";
  const unofficial = await get(unofficialName, `${WEB}/football/seasons/1993-94`);
  if (unofficial.status !== 200) fail(unofficialName, `status ${unofficial.status}`);
  const unofficialHtml = await unofficial.text();
  if (unofficialHtml.includes("גביע לייבו")) fail(unofficialName, "shows גביע לייבו");
  if (!unofficialHtml.includes("הישגי העונה")) fail(unofficialName, "no shelf");
  pass(unofficialName);

  // The squad section (T30): the API's squad reaches the page, server-rendered, with its
  // staff card, a row per position, the icons' names and the top scorer's mark.
  const squadName = "web /football/seasons/2021-22 (squad)";
  const squad = await get(squadName, `${WEB}/football/seasons/2021-22`);
  if (squad.status !== 200) fail(squadName, `status ${squad.status}`);
  const squadHtml = await squad.text();
  for (const mark of [
    'aria-labelledby="squad-heading"',
    "סגל וצוות מקצועי",
    "הצוות המקצועי",
    "שוערים",
    "מלך השערים",
    'aria-label="שחקן בית"',
    // The table of contents (T38): one navigation, the cup entry, and the panel it opens.
    'aria-label="תוכן עניינים"',
    'href="#games-cup"',
    'id="games-cup"',
  ]) {
    if (!squadHtml.includes(mark)) fail(squadName, `missing ${mark}`);
  }
  if (squadHtml.includes('href="#"')) fail(squadName, 'has href="#"');
  pass(squadName);

  // The menu lists each sport's latest seasons.
  const homeName = "web / menu seasons";
  const home = await get(homeName, `${WEB}/`);
  const homeHtml = await home.text();
  if (!homeHtml.includes('href="/football/seasons/2021-22"')) fail(homeName, "no season link");
  if (homeHtml.includes('href="#"')) fail(homeName, 'has href="#"');
  pass(homeName);

  for (const path of [
    "/football/seasons/1975-76",
    "/football/seasons/abc",
    "/basketball/seasons/1993-94",
  ]) {
    const notFoundName = `web ${path} is 404`;
    const notFoundResponse = await get(notFoundName, `${WEB}${path}`);
    if (notFoundResponse.status !== 404) fail(notFoundName, `status ${notFoundResponse.status}`);
    pass(notFoundName);
  }
}

console.log("smoke passed");
