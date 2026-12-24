// Drives the Chrome (or Edge) installed on this computer, with no package: `page-check.mjs`
// uses it, and a one-off script of a task imports it instead of writing its own.
//   const browser = await openBrowser();
//   const tab = await browser.tab({ width: 390 });
//   await tab.go("http://localhost:3000/");
//   await tab.ev("document.title"); await tab.shot("home.png");
//   await browser.close();
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

/** Below this width a page is opened as on a phone (the content's switch, D80). */
const PHONE_BELOW = 768;

function findBrowser() {
  const found = [process.env.CHROME_PATH, ...CANDIDATES].find((file) => file && existsSync(file));
  if (!found) throw new Error("no Chrome or Edge found: set CHROME_PATH to its program file");
  return found;
}

async function debuggerUrl(profile, child) {
  const file = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null) throw new Error(`the browser exited (code ${child.exitCode})`);
    if (existsSync(file)) {
      const [port, address] = readFileSync(file, "utf8").trim().split(/\r?\n/);
      if (address) return `ws://127.0.0.1:${port}${address}`;
    }
    await sleep(100);
  }
  throw new Error("the browser did not start within 15 s");
}

/** Start a headless browser with an empty profile of its own. Always `close()` it (`finally`). */
export async function openBrowser() {
  const profile = mkdtempSync(path.join(os.tmpdir(), "mp-browser-"));
  const child = spawn(
    findBrowser(),
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--disable-gpu",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const exited = new Promise((resolve) => child.once("exit", resolve));

  const pending = new Map();
  const listeners = new Map();
  let nextId = 1;
  let socket;

  const send = (method, params = {}, sessionId = undefined) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  async function close() {
    if (socket?.readyState === WebSocket.OPEN) send("Browser.close").catch(() => {});
    await Promise.race([exited, sleep(3000)]);
    if (child.exitCode === null) child.kill();
    // Windows lets go of the profile's files a moment after the exit.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      console.warn(`could not delete ${profile}`);
    }
  }

  try {
    socket = new WebSocket(await debuggerUrl(profile, child));
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = () => reject(new Error("cannot connect to the browser"));
    });
  } catch (error) {
    await close();
    throw error;
  }
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id === undefined) {
      listeners.get(message.sessionId)?.(message);
      return;
    }
    const call = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) call?.reject(new Error(message.error.message));
    else call?.resolve(message.result);
  };
  socket.onclose = () => {
    for (const { reject } of pending.values()) reject(new Error("the browser closed"));
    pending.clear();
  };

  /** One page. `width` under 768 is a phone (touch, no scrollbar taking room). */
  async function tab({ width = 1280, height = width < PHONE_BELOW ? 844 : 900, scale = 1 } = {}) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    /** Errors of the page since the last `go`: thrown, logged, and requests that failed. */
    let errors = [];
    let status = 0;
    let loaded = () => {};
    listeners.set(sessionId, ({ method, params }) => {
      if (method === "Page.loadEventFired") loaded();
      if (method === "Runtime.exceptionThrown") {
        const details = params.exceptionDetails;
        errors.push(details.exception?.description?.split("\n")[0] ?? details.text);
      }
      if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        errors.push(params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
      }
      if (method === "Network.responseReceived") {
        if (params.type === "Document") status = params.response.status;
        else if (params.response.status >= 400 && !params.response.url.endsWith("/favicon.ico")) {
          errors.push(`${params.response.status} ${params.response.url}`);
        }
      }
    });
    await Promise.all([call("Page.enable"), call("Runtime.enable"), call("Network.enable")]);

    const size = (newWidth, newHeight = height, newScale = scale) =>
      call("Emulation.setDeviceMetricsOverride", {
        width: newWidth,
        height: newHeight,
        deviceScaleFactor: newScale,
        mobile: newWidth < PHONE_BELOW,
      });
    await size(width);

    /** Run JavaScript in the page (a promise is awaited) and return its JSON value. */
    async function ev(expression) {
      const result = await call("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails) {
        const { exception, text } = result.exceptionDetails;
        throw new Error(exception?.description ?? text);
      }
      return result.result.value;
    }

    /** Open an address and wait for its load, its fonts and two frames. Returns the HTTP status. */
    async function go(url, timeout = 30_000) {
      errors = [];
      status = 0;
      const load = new Promise((resolve) => {
        loaded = () => resolve(true);
      });
      const { errorText } = await call("Page.navigate", { url });
      if (errorText) throw new Error(`${url}: ${errorText}`);
      const giveUp = new AbortController();
      const inTime = await Promise.race([
        load,
        sleep(timeout, false, { signal: giveUp.signal }).catch(() => false),
      ]);
      giveUp.abort();
      if (!inTime) throw new Error(`${url}: not loaded within ${timeout / 1000} s`);
      await ev(
        "document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))",
      );
      return status;
    }

    /** Save a PNG: the window, or the whole page with `full`. */
    async function shot(file, { full = false } = {}) {
      const { data } = await call("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: full,
        ...(full && {
          clip: { ...(await call("Page.getLayoutMetrics")).cssContentSize, x: 0, y: 0, scale: 1 },
        }),
      });
      writeFileSync(file, Buffer.from(data, "base64"));
    }

    const close = async () => {
      listeners.delete(sessionId);
      await send("Target.closeTarget", { targetId });
    };
    return { call, size, ev, go, shot, close, errors: () => [...errors] };
  }

  return { tab, close };
}
