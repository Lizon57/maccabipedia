import { describe, expect, it, vi } from "vitest";
import { pageLoaded, subscribeLoad } from "./use-page-loaded";

describe("usePageLoaded's parts", () => {
  it("is false while the page loads and true once it has", () => {
    vi.stubGlobal("document", { readyState: "interactive" });
    expect(pageLoaded()).toBe(false);
    vi.stubGlobal("document", { readyState: "complete" });
    expect(pageLoaded()).toBe(true);
  });

  it("tells of the load, until it is let go", () => {
    const page = new EventTarget();
    vi.stubGlobal("window", page);
    const onChange = vi.fn();
    const stop = subscribeLoad(onChange);
    page.dispatchEvent(new Event("load"));
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    page.dispatchEvent(new Event("load"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
