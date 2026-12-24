import { describe, expect, it } from "vitest";
import { namelessRoles, parseArgs, problems, shotName } from "./page-check.mjs";

describe("parseArgs", () => {
  it("defaults to a phone and a desktop, with no pictures", () => {
    expect(parseArgs(["/players/12"])).toEqual({
      widths: [390, 1280],
      out: null,
      scale: 1,
      status: 200,
      paths: ["/players/12"],
    });
  });

  it("reads every option and several pages", () => {
    const args = [
      "--widths=320,768",
      "--out=C:/shots",
      "--scale=2",
      "--status=404",
      "home",
      "nope",
    ];
    expect(parseArgs(args)).toEqual({
      widths: [320, 768],
      out: "C:/shots",
      scale: 2,
      status: 404,
      paths: ["/", "/nope"],
    });
  });

  it.each([
    [[], "at least one page"],
    [["--widths=390"], "at least one page"],
    [["--width=390", "/"], "--width=390"],
    [["--widths=390,x", "/"], "positive numbers"],
    [["C:/Program Files/Git/players/12"], "leave out the first slash"],
  ])("refuses %j", (args, message) => {
    expect(() => parseArgs(args)).toThrow(message);
  });
});

it("names a picture after its page and width", () => {
  expect(shotName("/", 390)).toBe("home-390.png");
  expect(shotName("/football/seasons/2021-22", 1280)).toBe("football_seasons_2021-22-1280.png");
});

it("counts the roles with no name, not the ignored or the named", () => {
  const node = (role, name, ignored = false) => ({ ignored, role: { value: role }, name });
  const nodes = [
    node("link", { value: "עונת 2021/22" }),
    node("link", { value: " " }),
    node("button", undefined),
    node("button", { value: "" }),
    node("button", { value: "" }, true),
    node("generic", { value: "" }),
  ];
  expect(namelessRoles(nodes)).toEqual({ link: 1, button: 2 });
});

describe("problems", () => {
  const facts = {
    scrollWidth: 390,
    clientWidth: 390,
    headings: 1,
    repeatedIds: [],
    widest: "",
  };
  const good = { status: 200, expected: 200, errors: [], facts, nameless: {} };

  it("has none for a good page", () => {
    expect(problems(good)).toEqual([]);
  });

  it("names each problem once", () => {
    const bad = {
      status: 500,
      expected: 200,
      errors: ["boom", "boom"],
      facts: { ...facts, scrollWidth: 412, widest: "div.wide", headings: 2, repeatedIds: ["a"] },
      nameless: { link: 2 },
    };
    expect(problems(bad)).toEqual([
      "status 500, expected 200",
      "scrolls sideways by 22px: div.wide",
      "2 h1 headings, expected 1",
      "repeated ids: a",
      "2 link with no name",
      "error: boom",
    ]);
  });
});
