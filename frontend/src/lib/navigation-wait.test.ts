import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearWait,
  endWait,
  getWait,
  markRetry,
  RETRY_MS,
  resetWait,
  SHOW_AFTER_MS,
  sameExcept,
  startWait,
  subscribe,
} from "./navigation-wait";

beforeEach(() => {
  vi.useFakeTimers();
  resetWait();
  endWait("/songs?q=a");
});

describe("the wait of a move", () => {
  it("shows the loader at 250 ms and not a moment before", () => {
    startWait("/players/5", "push");
    vi.advanceTimersByTime(SHOW_AFTER_MS - 1);
    expect(getWait()).toMatchObject({ kind: "page", shown: false });
    vi.advanceTimersByTime(1);
    expect(getWait()).toMatchObject({ kind: "page", shown: true, target: "/players/5" });
  });

  it("is the list's when only the query differs, the page's when the path does", () => {
    startWait("/songs?q=ab", "replace");
    expect(getWait()).toMatchObject({ kind: "list", from: "/songs?q=a", type: "replace" });
    startWait("/songs/3", "push");
    expect(getWait()?.kind).toBe("page");
  });

  it("is ended by the page that lands, and a move that has landed shows nothing", () => {
    startWait("/players/5", "push");
    vi.advanceTimersByTime(SHOW_AFTER_MS - 1);
    endWait("/players/5");
    vi.advanceTimersByTime(1000);
    expect(getWait()).toBeNull();
  });

  it("keeps the first clock when a newer move replaces the target", () => {
    startWait("/songs?q=ab", "replace");
    vi.advanceTimersByTime(200);
    startWait("/songs?q=abc", "replace");
    expect(getWait()).toMatchObject({ target: "/songs?q=abc", shown: false });
    vi.advanceTimersByTime(50);
    expect(getWait()).toMatchObject({ target: "/songs?q=abc", shown: true });
    startWait("/songs?q=abcd", "replace");
    expect(getWait()).toMatchObject({ target: "/songs?q=abcd", shown: true });
  });

  it("starts no wait for the place on screen, and ends one that was on", () => {
    startWait("/songs?q=a", "traverse");
    expect(getWait()).toBeNull();
    startWait("/songs?q=a#results", "push");
    expect(getWait()).toBeNull();
    startWait("/players/5", "push");
    vi.advanceTimersByTime(SHOW_AFTER_MS);
    startWait("/songs?q=a", "traverse");
    expect(getWait()).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(getWait()).toBeNull();
  });

  it("ignores the # of a target and an address on another site", () => {
    startWait("/players/5#top", "push");
    expect(getWait()?.target).toBe("/players/5");
    clearWait();
    startWait("https://example.com/songs?q=a", "push");
    expect(getWait()).toBeNull();
  });

  it("tells its readers at each change", () => {
    const heard = vi.fn();
    const stop = subscribe(heard);
    startWait("/players/5", "push");
    vi.advanceTimersByTime(SHOW_AFTER_MS);
    clearWait();
    stop();
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it("shows the loader again for a second after 'try again', then the card", () => {
    startWait("/players/5", "push");
    vi.advanceTimersByTime(SHOW_AFTER_MS);
    markRetry();
    expect(getWait()?.retrying).toBe(true);
    vi.advanceTimersByTime(RETRY_MS);
    expect(getWait()).toMatchObject({ retrying: false, shown: true });
  });
});

describe("sameExcept", () => {
  it("is true when only the ignored parameters differ", () => {
    expect(sameExcept("/songs?q=a", "/songs?q=a&show=60", ["show"])).toBe(true);
    expect(sameExcept("/songs?q=a&show=60", "/songs?show=100&q=a", ["show"])).toBe(true);
  });

  it("is false for another path or another filter", () => {
    expect(sameExcept("/songs?q=a", "/songs?q=b&show=60", ["show"])).toBe(false);
    expect(sameExcept("/songs?q=a", "/players?q=a", ["show"])).toBe(false);
    expect(sameExcept("/songs?q=a", "/songs?q=a&show=60", [])).toBe(false);
  });
});

describe("one address, one place", () => {
  it("reads the slash at the end, + and %20, and a query asked from the page as one place", () => {
    startWait("/songs/?q=a", "push");
    expect(getWait()).toBeNull();
    endWait("/songs?q=a+b");
    startWait("/songs?q=a%20b", "push");
    expect(getWait()).toBeNull();
    startWait("?q=a+b", "replace");
    expect(getWait()).toBeNull();
    startWait("?q=c", "replace");
    expect(getWait()).toMatchObject({ target: "/songs?q=c", kind: "list" });
  });

  it("keeps the # for 'try again' and leaves it out of the comparison", () => {
    startWait("/songs?q=b#results", "push");
    expect(getWait()).toMatchObject({ target: "/songs?q=b", address: "/songs?q=b#results" });
  });
});
