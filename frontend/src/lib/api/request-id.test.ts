import { describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({ value: null as string | null, fails: false }));
vi.mock("next/headers", () => ({
  headers: async () => {
    if (seen.fails) throw new Error("outside a request");
    return new Headers(seen.value === null ? {} : { "x-request-id": seen.value });
  },
}));

import { currentRequestId, isRequestId } from "./request-id";

const ID = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";

describe("isRequestId", () => {
  it("takes a well-formed UUID only", () => {
    expect(isRequestId(ID)).toBe(true);
    expect(isRequestId(ID.toUpperCase())).toBe(true);
    for (const bad of ["", "nope", `${ID}\n`, `${ID}x`, ID.replaceAll("-", ""), null, undefined]) {
      expect(isRequestId(bad)).toBe(false);
    }
  });
});

describe("currentRequestId", () => {
  it("is the request's header when it is well formed", async () => {
    seen.fails = false;
    seen.value = ID;
    await expect(currentRequestId()).resolves.toBe(ID);
  });

  it("is null for a missing or malformed one, and outside a request", async () => {
    seen.fails = false;
    seen.value = null;
    await expect(currentRequestId()).resolves.toBeNull();
    seen.value = "forged\nline";
    await expect(currentRequestId()).resolves.toBeNull();
    seen.fails = true;
    await expect(currentRequestId()).resolves.toBeNull();
  });
});
