import { expect, it, vi } from "vitest";
import { siteUrl } from "./site-url";

it("is null for a setting that is missing or no address, so no page fails on it", () => {
  const read = (text: string | undefined) => {
    vi.stubEnv("SITE_URL", text);
    return siteUrl()?.href ?? null;
  };
  expect(read(" https://site.test ")).toBe("https://site.test/");
  const wrong = [undefined, "", "www.site.test", "www.site.test:443", "localhost:3100"];
  expect(wrong.map(read)).toEqual(wrong.map(() => null));
});
