// End-to-end smoke check against the running web app (:3000) and, through its /api rewrite, the API.
// Usage: node scripts/smoke.mjs   (env: WEB_URL)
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

// 1. The /api rewrite reaches FastAPI.
{
  const name = "web /api/health (rewrite)";
  const response = await get(name, `${WEB}/api/health`);
  if (response.status !== 200) fail(name, `status ${response.status}`);
  const body = await response.json().catch(() => null);
  if (body?.status !== "ok") fail(name, `unexpected body ${JSON.stringify(body)}`);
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

console.log("smoke passed");
