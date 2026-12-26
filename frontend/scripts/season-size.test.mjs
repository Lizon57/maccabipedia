import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { seasonSize } from "./season-size.mjs";

const json = (body) => ({ status: 200, json: async () => body });
const html = (kb) => ({
  status: 200,
  // Random-looking bytes do not shrink: about `kb` KB gzipped.
  text: async () => {
    let seed = kb;
    let text = "";
    while (gzipSync(Buffer.from(text)).length < kb * 1024) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      text += seed.toString(36);
    }
    return text;
  },
});

/** A site of one sport with the given season pages (slug -> response). */
function site(pages, seasons = Object.keys(pages)) {
  return async (url) => {
    const { pathname } = new URL(url);
    if (pathname === "/api/sports") return json([{ sport: "football" }]);
    if (pathname === "/api/sports/football/seasons") {
      return json(seasons.map((slug) => ({ season: { slug } })));
    }
    return pages[pathname.split("/").pop()] ?? { status: 404 };
  };
}

const web = "http://x";

it("passes when every season page is under the limit and names the heaviest", async () => {
  const { code, lines } = await seasonSize({
    web,
    fetchImpl: site({ "2020-21": html(1), "2021-22": html(2) }),
  });
  expect(code).toBe(0);
  expect(lines[0]).toMatch(/^heaviest football: \/football\/seasons\/2021-22 /);
});

it("fails a page over the limit, and only that page", async () => {
  const { code, lines } = await seasonSize({
    web,
    limitKb: 3,
    fetchImpl: site({ "2020-21": html(1), "2021-22": html(5) }),
  });
  expect(code).toBe(1);
  const failures = lines.filter((line) => line.startsWith("FAIL"));
  expect(failures).toHaveLength(2); // the page and the summary
  expect(failures[0]).toContain("/football/seasons/2021-22");
});

it("fails a status other than 200", async () => {
  const { code, lines } = await seasonSize({
    web,
    fetchImpl: site({ "2020-21": html(1) }, ["2020-21", "2021-22"]),
  });
  expect(code).toBe(1);
  expect(lines.join("\n")).toContain("/football/seasons/2021-22  status 404");
});

it("fails when there is no season at all", async () => {
  const { code } = await seasonSize({ web, fetchImpl: site({}, []) });
  expect(code).toBe(1);
});

it("fails a sport with no seasons even when another has pages", async () => {
  const fetchImpl = async (url) => {
    const { pathname } = new URL(url);
    if (pathname === "/api/sports") return json([{ sport: "football" }, { sport: "volleyball" }]);
    if (pathname === "/api/sports/football/seasons") return json([{ season: { slug: "2020-21" } }]);
    if (pathname === "/api/sports/volleyball/seasons") return json([]);
    return html(1);
  };
  const { code, lines } = await seasonSize({ web, fetchImpl });
  expect(code).toBe(1);
  expect(lines).toContain("FAIL volleyball: no seasons");
});

it("compares bytes: at the limit passes, one byte over fails", async () => {
  const body = "x".repeat(5000) + Array.from({ length: 300 }, (_, i) => i * 7919).join(",");
  const bytes = gzipSync(Buffer.from(body)).length;
  const fetchImpl = site({ "2020-21": { status: 200, text: async () => body } });
  expect((await seasonSize({ web, limitKb: bytes / 1024, fetchImpl })).code).toBe(0);
  const over = await seasonSize({ web, limitKb: (bytes - 1) / 1024, fetchImpl });
  expect(over.code).toBe(1);
  expect(over.lines.join("\n")).toContain(`html ${bytes} bytes gzipped, over ${bytes - 1}`);
});
