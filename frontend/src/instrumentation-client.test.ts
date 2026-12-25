import { beforeEach, describe, expect, it, vi } from "vitest";

const written = vi.fn();
let wait: typeof import("./lib/navigation-wait");

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    location: new URL("http://localhost/songs"),
    history: { pushState: written, replaceState: written },
  });
  // Both fresh for each test: the file wraps the history of this test, and they share one store.
  vi.resetModules();
  wait = await import("./lib/navigation-wait");
  await import("./instrumentation-client");
  wait.endWait("/songs");
});

describe("a write into the history", () => {
  it("ends the wait just after it, not inside it: Next writes where React forbids updates", async () => {
    wait.startWait("/players/5", "push");
    window.history.pushState(null, "", "/songs");
    expect(written).toHaveBeenCalledWith(null, "", "/songs");
    expect(wait.getWait()).not.toBeNull();
    await Promise.resolve();
    expect(wait.getWait()).toBeNull();
  });

  it("leaves a move that starts right after it alone, as Back does through HashEntries", async () => {
    wait.startWait("/players/5", "push");
    window.history.replaceState(null, "", "/songs");
    wait.startWait("/players/6", "traverse");
    await Promise.resolve();
    expect(wait.getWait()).toMatchObject({ target: "/players/6" });
  });
});
