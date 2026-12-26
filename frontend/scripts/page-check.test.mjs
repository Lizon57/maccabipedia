import { describe, expect, it } from "vitest";
import { axeLine, gzipKb, parseArgs, problems, shotName } from "./page-check.mjs";

describe("parseArgs", () => {
  it("reads every option and several pages", () => {
    const args = [
      "--widths=320,768",
      "--out=C:/shots",
      "--scale=2",
      "--status=404",
      "--max-kb=25",
      "home",
      "nope",
    ];
    expect(parseArgs(args)).toEqual({
      widths: [320, 768],
      out: "C:/shots",
      scale: 2,
      status: 404,
      maxKb: 25,
      speed: false,
      paths: ["/", "/nope"],
    });
  });

  it("reads --speed, which needs no page names", () => {
    expect(parseArgs(["--speed"])).toMatchObject({ speed: true, paths: [] });
    expect(parseArgs(["--speed", "songs"]).paths).toEqual(["/songs"]);
    expect(() => parseArgs(["--widths=390"])).toThrow("name at least one page");
  });

  it("has no size budget unless asked", () => {
    expect(parseArgs(["home"]).maxKb).toBeNull();
  });

  it("refuses a page path that Git Bash rewrote into a Windows path", () => {
    expect(() => parseArgs(["C:/Program Files/Git/players/12"])).toThrow(
      "leave out the first slash",
    );
  });

  it("refuses a budget that is not a positive number", () => {
    expect(() => parseArgs(["--max-kb=0", "home"])).toThrow("take positive numbers");
  });
});

it("names a picture after its page and width", () => {
  expect(shotName("/", 390)).toBe("home-390.png");
  expect(shotName("/football/seasons/2021-22", 1280)).toBe("football_seasons_2021-22-1280.png");
});

it("measures the gzipped size in KB: a repeated text is small, a varied one is not", () => {
  let seed = 1;
  const varied = Array.from({ length: 20_480 }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return String.fromCharCode(97 + (seed % 26));
  }).join("");
  expect(gzipKb("a".repeat(100_000))).toBeLessThan(1);
  // 20 KB of letters that do not repeat compress to a few KB, not to nothing.
  expect(gzipKb(varied)).toBeGreaterThan(3);
  expect(gzipKb(varied)).toBeLessThan(14);
});

it("writes an axe violation as one line with its first place", () => {
  const line = axeLine({ id: "label", nodes: [{ target: ["main", "input"] }, { target: ["x"] }] });
  expect(line).toBe("axe label: 2 place(s), first main input");
});

describe("problems", () => {
  const facts = { scrollWidth: 390, clientWidth: 390, headings: 1, repeatedIds: [], widest: "" };
  const good = { status: 200, expected: 200, errors: [], facts, axe: [], kb: 20, maxKb: null };

  it("has none for a good page", () => {
    expect(problems(good)).toEqual([]);
  });

  it("names each problem once", () => {
    const bad = {
      status: 500,
      expected: 200,
      errors: ["boom", "boom"],
      facts: {
        ...facts,
        scrollWidth: 412,
        widest: "div.wide",
        headings: 2,
        repeatedIds: ["a", "b"],
      },
      axe: ["axe label: 1 place(s), first input"],
      kb: 30.5,
      maxKb: 25,
    };
    expect(problems(bad)).toEqual([
      "status 500, expected 200",
      "scrolls sideways by 22px: div.wide",
      "2 h1 headings, expected 1",
      "repeated ids: a, b",
      "axe label: 1 place(s), first input",
      "HTML is 30.5 KB gzipped, over --max-kb=25",
      "error: boom",
    ]);
  });

  it("checks the size only when a budget is given", () => {
    expect(problems({ ...good, kb: 99 })).toEqual([]);
    expect(problems({ ...good, kb: 25, maxKb: 25 })).toEqual([]);
  });
});
