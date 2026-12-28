import { describe, expect, it } from "vitest";
import { factLines, screenOptions, watchErrors } from "./sound-page.mjs";

const facts = { over: 0, widest: "", headings: 1, repeatedIds: [], deadLinks: 0 };

describe("factLines", () => {
  it("has none for a sound page", () => {
    expect(factLines(facts)).toEqual([]);
  });

  it("names every rule a page breaks", () => {
    const bad = {
      over: 22,
      widest: "div.wide",
      headings: 2,
      repeatedIds: ["a", "b"],
      deadLinks: 3,
    };
    expect(factLines(bad)).toEqual([
      "scrolls sideways by 22px: div.wide",
      "2 visible h1, expected 1",
      "repeated ids: a, b",
      '3 links to "#"',
    ]);
  });
});

it("opens a width under 768 as a phone", () => {
  expect(screenOptions(767)).toEqual({
    viewport: { width: 767, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  expect(screenOptions(768)).toMatchObject({ viewport: { height: 900 }, isMobile: false });
});

describe("watchErrors", () => {
  /** A stand-in for a page: it keeps the listeners and lets the test send them events. */
  function watched(options) {
    const listeners = {};
    const read = watchErrors({ on: (name, listener) => (listeners[name] = listener) }, options);
    return { read, send: (name, event) => listeners[name](event) };
  }
  const answer = (status, type) => ({
    status: () => status,
    url: () => `http://x/${type}`,
    request: () => ({ resourceType: () => type }),
  });
  const said = (type, text) => ({ type: () => type, text: () => text });

  it("keeps errors, failed requests and answers of 400 and above", () => {
    const { read, send } = watched();
    send("pageerror", new Error("boom\nat a place"));
    send("console", said("error", "bad"));
    send("console", said("error", "Failed to load resource: 404"));
    send("console", said("log", "fine"));
    send("requestfailed", { url: () => "http://x/y", failure: () => ({ errorText: "net::ERR" }) });
    send("response", answer(200, "image"));
    send("response", answer(404, "document"));
    expect(read()).toEqual([
      "error: boom",
      "console: bad",
      "failed: http://x/y net::ERR",
      "404 http://x/document",
    ]);
  });

  it("leaves the page's own status to a caller that checks it", () => {
    const { read, send } = watched({ ownStatus: true });
    send("response", answer(404, "document"));
    send("response", answer(500, "fetch"));
    expect(read()).toEqual(["500 http://x/fetch"]);
  });
});
