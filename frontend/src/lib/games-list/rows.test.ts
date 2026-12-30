import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIRST_GAMES } from "./rows";

// A guard: the API sends a view's first games, the web shows as many closed. Two files, one number.
const BACK_END = new URL(
  "../../../../backend/src/maccabipedia/api/parts/games_list.py",
  import.meta.url,
);

describe("FIRST_GAMES", () => {
  it("is the number the API sends of each view", () => {
    const written = readFileSync(BACK_END, "utf8").match(/^FIRST_GAMES = (\d+)/m)?.[1];
    expect(Number(written)).toBe(FIRST_GAMES);
  });
});
