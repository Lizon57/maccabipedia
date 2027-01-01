import { expect, it, vi } from "vitest";
import { subscribePrint, wasPrinted } from "./use-printed";

it("is true from the print on, and tells of it until it is let go", () => {
  const page = new EventTarget();
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  vi.stubGlobal("addEventListener", page.addEventListener.bind(page));
  vi.stubGlobal("removeEventListener", page.removeEventListener.bind(page));
  const onChange = vi.fn();
  const stop = subscribePrint(onChange);

  media.dispatchEvent(new Event("change")); // another media: no print
  expect(wasPrinted()).toBe(false);
  page.dispatchEvent(new Event("beforeprint"));
  expect(wasPrinted()).toBe(true);
  expect(onChange).toHaveBeenCalledTimes(1);

  stop();
  page.dispatchEvent(new Event("beforeprint"));
  expect(onChange).toHaveBeenCalledTimes(1);
});
