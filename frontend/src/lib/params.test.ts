import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SPORTS } from "./params";

const spec = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "..", "..", "backend", "openapi.json"), "utf8"),
);

describe("contract drift", () => {
  it("SPORTS equals the Sport enum, in order", () => {
    expect([...SPORTS]).toEqual(spec.components.schemas.Sport.enum);
  });
});
