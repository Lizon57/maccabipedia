import http from "node:http";
import { expect, it } from "vitest";
import { BUILT_WEB, notMeasurable, OWN_WEB, pagesAtOnce, webUrl } from "./web-url.mjs";

it("goes to our own server unless WEB_URL names another", () => {
  expect(webUrl({})).toBe(OWN_WEB);
  expect(webUrl({}, BUILT_WEB)).toBe(BUILT_WEB);
  expect(webUrl({ WEB_URL: "http://127.0.0.1:3000" })).toBe("http://127.0.0.1:3000");
});

it("opens one page at a time on the owner's port", () => {
  expect(pagesAtOnce("http://localhost:3000", 4)).toBe(1);
  expect(pagesAtOnce("http://127.0.0.1:3000/", 4)).toBe(1);
  expect(pagesAtOnce(OWN_WEB, 4)).toBe(4);
  expect(pagesAtOnce("https://example.test", 4)).toBe(4);
});

it("measures a built site only", async () => {
  let cache = "public, max-age=2592000, stale-while-revalidate=31536000";
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { "cache-control": cache }).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const web = `http://127.0.0.1:${server.address().port}`;
  expect(await notMeasurable(web)).toBeNull();
  cache = "public, max-age=0"; // `next dev`
  expect(await notMeasurable(web)).toContain("no built site");
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  expect(await notMeasurable(web)).toContain("does not answer");
});
