import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deploy,
  get,
  hidden,
  main,
  putPicture,
  removePicture,
  signed,
  upload,
} from "./pictures.mjs";

const md5 = (text) => createHash("md5").update(text).digest("hex");
const sha1 = (text) => createHash("sha1").update(text).digest("hex");

let root;
beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "mp-pictures-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

beforeEach(() => {
  for (const [name, value] of Object.entries({
    R2_ACCOUNT_ID: "the-account",
    R2_ACCESS_KEY_ID: "the-key",
    R2_SECRET_ACCESS_KEY: "the-secret",
    R2_BUCKET: "the-bucket",
    CF_API_TOKEN: "the-token",
  })) {
    vi.stubEnv(name, value);
  }
  vi.spyOn(console, "log").mockImplementation(() => {});
});

/** A folder of its own with these files. */
function folder(files) {
  const dir = mkdtempSync(path.join(root, "f-"));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

/** R2's S3 API over `objects` (name to text); `sent` lists the PUTs. */
function bucket(objects) {
  const sent = [];
  vi.stubGlobal("fetch", async (url, { method, body, headers }) => {
    const name = decodeURIComponent(url.pathname.split("/").slice(2).join("/"));
    expect(headers.authorization).toContain("Credential=the-key/");
    if (method === "PUT") {
      sent.push({
        name,
        type: headers["content-type"],
        once: headers["if-none-match"],
        sha1: headers["x-amz-meta-sha1"],
      });
      objects[name] = String(body);
      return new Response("");
    }
    if (name) return new Response(objects[name]);
    const entries = Object.entries(objects).map(
      ([key, text]) =>
        `<Contents><Key>${key}</Key><ETag>&quot;${md5(text)}&quot;</ETag><Size>${text.length}</Size></Contents>`,
    );
    return new Response(`<ListBucketResult>${entries.join("")}</ListBucketResult>`);
  });
  return sent;
}

describe("signed", () => {
  // The GET Object example of AWS's Signature Version 4 documentation, with its public keys.
  it("signs as AWS says", () => {
    const headers = signed({
      method: "GET",
      url: new URL("https://examplebucket.s3.amazonaws.com/test.txt"),
      headers: { range: "bytes=0-9" },
      keyId: "AKIAIOSFODNN7EXAMPLE",
      secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      now: new Date("2013-05-24T00:00:00Z"),
      region: "us-east-1",
    });
    expect(headers.authorization).toContain(
      "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });
});

describe("upload", () => {
  const files = { "a/one.jpg": "first", "two.webp": "second" };

  it("without --send shows what is missing, and sends and writes nothing", async () => {
    const sent = bucket({ "a/one.jpg": "first" });
    await upload({ folder: folder(files), send: false });
    expect(sent).toEqual([]);
    expect(console.log).toHaveBeenCalledWith("missing two.webp (6 bytes)");
  });

  it("sends what is missing, once", async () => {
    const sent = bucket({ "old.png": "gone here" });
    const dir = folder(files);
    await upload({ folder: dir, send: true });
    expect(sent).toEqual([
      { name: "a/one.jpg", type: "image/jpeg", once: "*", sha1: sha1("first") },
      { name: "two.webp", type: "image/webp", once: "*", sha1: sha1("second") },
    ]);
    await upload({ folder: dir, send: true });
    expect(sent).toHaveLength(2);
  });

  it("says which of the names it sends no list holds", async () => {
    bucket({});
    const listed = "tickets/banner/collage.webp";
    await upload({ folder: folder({ [listed]: "a", "new.webp": "b" }), send: false });
    const said = console.log.mock.calls.flat().filter((line) => line.startsWith("in no list"));
    expect(said).toEqual(["in no list, add to pictures-by-hand.json: new.webp"]);
  });

  it("refuses a name the bucket holds with other bytes, and sends nothing", async () => {
    const sent = bucket({ "two.webp": "other" });
    await expect(upload({ folder: folder(files), send: true })).rejects.toThrow("two.webp");
    expect(sent).toEqual([]);
  });
});

describe("a synced picture", () => {
  it("is stored with its sha1, over a name only when asked, and can be deleted", async () => {
    const calls = [];
    vi.stubGlobal("fetch", async (url, { method, headers }) => {
      calls.push({ method, path: url.pathname, headers });
      return new Response("");
    });
    const picture = { type: "image/jpeg", sha1: "abc" };
    await putPicture("a/b.jpg", "bytes", picture);
    await putPicture("a/b.jpg", "bytes", { ...picture, replace: true });
    await removePicture("a/b.jpg");
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      "PUT /the-bucket/a/b.jpg",
      "PUT /the-bucket/a/b.jpg",
      "DELETE /the-bucket/a/b.jpg",
    ]);
    expect(calls[0].headers).toMatchObject({ "x-amz-meta-sha1": "abc", "if-none-match": "*" });
    expect(calls[0].headers.authorization).toContain("x-amz-meta-sha1");
    expect(calls[1].headers).not.toHaveProperty(["if-none-match"]);
  });
});

describe("--from", () => {
  // Both answers come before the settings are read, so these touch no file of the computer's.
  it("with no value is a usage error, and a folder that is not there fails", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await main(["upload", "--from"])).toBe(2);
    expect(await main(["upload", "--from", "--send"])).toBe(2);
    expect(await main(["get", "--from"])).toBe(2);
    const nowhere = path.join(root, "nowhere");
    expect(await main(["upload", "--from", nowhere])).toBe(1);
    expect(said).toHaveBeenLastCalledWith(`no such folder: ${nowhere}`);
  });
});

describe("get", () => {
  it("fills the folder with what it lacks, and writes over nothing", async () => {
    bucket({ "a/one.jpg": "of the bucket", "two.webp": "second" });
    const dir = folder({ "a/one.jpg": "mine" });
    await get({ folder: dir });
    expect(readFileSync(path.join(dir, "a", "one.jpg"), "utf8")).toBe("mine");
    expect(readFileSync(path.join(dir, "two.webp"), "utf8")).toBe("second");
  });

  it("fetches only the names under a prefix", async () => {
    bucket({ "a/one.jpg": "first", "two.webp": "second" });
    const dir = folder({});
    await get({ folder: dir, prefix: "a/" });
    expect(readFileSync(path.join(dir, "a", "one.jpg"), "utf8")).toBe("first");
    expect(() => readFileSync(path.join(dir, "two.webp"))).toThrow();
    expect(console.log).toHaveBeenLastCalledWith("1 in the bucket under a/, 1 fetched");
  });
});

describe("deploy", () => {
  it("sends the Worker with the bucket, the resizer and its cache, and turns its address on", async () => {
    const calls = [];
    vi.stubGlobal("fetch", async (url, { method, body }) => {
      calls.push({ route: `${method} ${url.split("/the-account")[1]}`, body });
      return Response.json({ success: true, result: { subdomain: "name" } });
    });
    expect(await deploy("export default {};")).toBe("https://pictures.name.workers.dev");
    expect(calls.map((call) => call.route)).toEqual([
      "PUT /workers/scripts/pictures",
      "POST /workers/scripts/pictures/subdomain",
      "GET /workers/subdomain",
    ]);
    expect(JSON.parse(await calls[0].body.get("metadata").text())).toMatchObject({
      bindings: [
        { type: "r2_bucket", name: "BUCKET", bucket_name: "the-bucket" },
        { type: "images", name: "IMAGES" },
      ],
      cache_options: { enabled: true },
    });
  });
});

describe("hidden", () => {
  it("takes every setting's value out of a message", () => {
    expect(hidden("https://the-account.r2.test/the-bucket the-token the-secret the-key")).toBe(
      "https://<R2_ACCOUNT_ID>.r2.test/<R2_BUCKET> <CF_API_TOKEN> <R2_SECRET_ACCESS_KEY> <R2_ACCESS_KEY_ID>",
    );
  });
});
