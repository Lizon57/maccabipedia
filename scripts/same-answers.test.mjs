import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  apiPaths,
  compare,
  failures,
  firstDifference,
  main,
  namedPages,
  reportLines,
  samplePages,
  save,
  spread,
  stripPage,
} from "./same-answers.mjs";

const SPEC = JSON.parse(
  readFileSync(fileURLToPath(new URL("../backend/openapi.json", import.meta.url)), "utf8"),
);
const PAGES = {
  sports: [
    {
      sport: "football",
      seasons: ["2001-02"],
      games: [7],
      opponents: [9],
      venues: [8],
      competitions: [6],
    },
  ],
  players: [3],
  coaches: [5],
  songs: [4],
  library: [2],
};

let root;
let server;
let base;
// What the stand-in server answers, by path; anything else is a 404.
let answers = {};
beforeAll(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), "mp-same-"));
  server = http.createServer((request, response) => {
    const body = answers[request.url];
    response.writeHead(body === undefined ? 404 : 200, { "content-type": "application/json" });
    response.end(body ?? "{}");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(root, { recursive: true, force: true });
});

it("asks for every GET of the contract but the health", () => {
  const asked = apiPaths(PAGES, SPEC);
  const missed = Object.keys(SPEC.paths).filter((template) => {
    const pattern = new RegExp(`^${template.replace(/\{\w+\}/g, "[^/]+")}$`);
    return !asked.some((path) => pattern.test(path));
  });
  expect(missed).toEqual(["/api/health"]);
  expect(new Set(asked).size).toBe(asked.length);
});

it("takes a sample of the pages spread over each kind", () => {
  expect(spread([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
  expect(spread([1, 2], 3)).toEqual([1, 2]);
  expect(samplePages(PAGES)).toContain("/football/games/7");
});

it("strips what a build or a render changes from a page, and keeps its data", () => {
  const page = ({ build, chunk, rows, preload = "", cut = "" }) =>
    `<html>${preload}<link rel="stylesheet" href="/_next/static/${chunk}.css"/><p>שלום${cut}</p><script src="/_next/static/${chunk}.js"></script><script>self.__next_f.push([1,${JSON.stringify(`0:{"b":"${build}"}\n${rows}\n`)}])</script></html>`;
  const one = page({
    build: "aaa",
    chunk: "x1",
    rows: '1:I[5,["$4"],"A"]\n2:["$L1",{"n":3},"$1:props"]',
  });
  const two = page({
    build: "bbb",
    chunk: "y2",
    rows: '9:["$L8",{"n":3},"$8:props"]\n8:I[6,["$4"],"A"]',
    preload: '<link rel="preload" href="/a.svg" as="image"/>',
    cut: "<!-- -->",
  });
  expect(stripPage(one)).toBe(stripPage(two));
  expect(stripPage(one)).toContain("שלום");
  expect(stripPage(one)).not.toBe(stripPage(one.replace('\\"n\\":3', '\\"n\\":4')));
});

it("names the first field that differs", () => {
  expect(firstDifference({ a: [{ b: 1 }] }, { a: [{ b: 2 }] })).toBe("a[0].b: 1 -> 2");
  expect(firstDifference({ a: 1 }, { a: 1, c: null })).toBe("c: absent -> null");
  expect(firstDifference({ a: 1 }, { a: 1 })).toBeNull();
});

it("saves the answers and tells which differ, are missing or are new", async () => {
  const entries = (...paths) => paths.map((path) => ({ path, url: `${base}${path}` }));
  const [one, two] = [path.join(root, "one"), path.join(root, "two")];
  answers = { "/a": '{"n":1}', "/b": "[1]", "/gone": "1" };
  await save(one, entries("/a", "/b", "/gone"));
  expect(reportLines(compare(one, one))).toEqual(["3 the same, 0 differ, 0 missing, 0 new"]);
  answers = { "/a": '{"n":2}', "/new": "1" };
  await save(two, entries("/a", "/b", "/new"));
  expect(reportLines(compare(one, two))).toEqual([
    "0 the same, 2 differ, 1 missing, 1 new",
    "differ:",
    "  /a  n: 1 -> 2",
    "  /b  status 200 -> 404",
    "missing:",
    "  /gone",
    "new:",
    "  /new",
  ]);
  await expect(save(one, entries("/a"))).rejects.toThrow("is not empty");
});

it("a save with a failed answer fails, but for a statistic a sport does not have", async () => {
  vi.stubEnv("API_URL", base);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  answers = Object.fromEntries(
    apiPaths(PAGES, SPEC)
      .filter((key) => !key.includes("/leaders/"))
      .map((key) => [key, "{}"]),
  );
  answers["/api/pages"] = JSON.stringify(PAGES);
  expect(await main(["save", path.join(root, "good")])).toBe(0);
  delete answers["/api/songs/4"];
  expect(await main(["save", path.join(root, "bad")])).toBe(1);
  expect(errors).toHaveBeenLastCalledWith("  /api/songs/4  404");
  expect(failures({ "/api/x/leaders/a/b": { status: 500 } })).toEqual(["/api/x/leaders/a/b  500"]);
});

it("reads the pages of a file as the page check does, and refuses one that names none", () => {
  expect(namedPages("\uFEFFhome\r\nplayers/12\n\n/songs/4\n")).toEqual([
    "/",
    "/players/12",
    "/songs/4",
  ]);
  expect(() => namedPages("\n")).toThrow("names no page");
});
