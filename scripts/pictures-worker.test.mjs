import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import worker from "./pictures-worker.mjs";

const KEPT = "public, max-age=2592000, stale-while-revalidate=31536000";
const PHOTO = "players/banner/a.jpg";
const STILL = "songs/stills/b.jpg";

/** A bucket of two pictures, and a resize that answers with its width, or fails. */
function storage({ fails = false, names = [PHOTO, STILL] } = {}) {
  const asked = [];
  const looked = [];
  const env = {
    BUCKET: {
      get: async (name) => {
        looked.push(name);
        return names.includes(name)
          ? { body: `stored ${name}`, httpMetadata: { contentType: "image/jpeg" } }
          : null;
      },
    },
    IMAGES: {
      input: () => ({
        transform: (options) => ({
          output: async (format) => {
            asked.push({ ...options, ...format });
            if (fails) throw new Error("9422: no free resizes left");
            return { response: () => new Response(`resized to ${options.width}`) };
          },
        }),
      }),
    },
  };
  const get = (address, method = "GET") =>
    worker.fetch(new Request(`http://pictures.test${address}`, { method }), env);
  return { asked, looked, get };
}

const headers = (response) => Object.fromEntries(response.headers);

describe("the pictures' Worker", () => {
  it("serves a picture as stored, with its type, kept 30 days and never sniffed", async () => {
    const { asked, get } = storage();
    const response = await get(`/${STILL}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(`stored ${STILL}`);
    expect(headers(response)).toEqual({
      "content-type": "image/jpeg",
      "cache-control": KEPT,
      "x-content-type-options": "nosniff",
    });
    expect(asked).toEqual([]);
  });

  it("makes a banner photo at each of our widths, never larger than it is", async () => {
    const { asked, get } = storage();
    for (const width of [800, 1080, 1280]) {
      const response = await get(`/w${width}/${PHOTO}`);
      expect(await response.text()).toBe(`resized to ${width}`);
      expect(headers(response)).toMatchObject({
        "content-type": "image/webp",
        "cache-control": KEPT,
      });
    }
    expect(asked[0]).toEqual({ width: 800, fit: "scale-down", format: "image/webp", quality: 75 });
    expect(asked.map((ask) => ask.quality)).toEqual([75, 55, 75]);
  });

  it("answers 404, not kept, and resizes nothing, for what is none of ours", async () => {
    const { asked, get } = storage();
    for (const address of [
      `/w999/${PHOTO}`,
      `/w801/${PHOTO}`,
      `/w800/${STILL}`, // no banner photo
      "/w800/players/banner/none.jpg",
      "/players/banner/none.jpg",
      "/",
      "/w800/",
      "/?list-type=2",
      "/players%2F..%2Fsecret",
      "/%E0%A4%A",
    ]) {
      const response = await get(address);
      expect(response.status, address).toBe(404);
      expect(response.headers.get("cache-control"), address).toBe("no-store");
    }
    for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
      expect((await get(`/${STILL}`, method)).status, method).toBe(404);
    }
    expect((await get(`/${STILL}`, "HEAD")).status).toBe(200);
    expect(asked).toEqual([]);
  });

  it("knows one address for a picture: no other spelling and no query reaches the bucket", async () => {
    const { asked, looked, get } = storage();
    for (const address of [
      `/w0800/${PHOTO}`,
      `/w800/${PHOTO}?x=1`,
      `/w800/${PHOTO}?`,
      `/${PHOTO}?v=2`,
      `/w800/%70layers/banner/a.jpg`,
      `/w800%2F${PHOTO}`,
      `/w800//${PHOTO}`,
      `/w800/${PHOTO}/`,
      `//${PHOTO}`,
      `/w999/${PHOTO}`,
    ]) {
      expect((await get(address)).status, address).toBe(404);
    }
    expect(looked).toEqual([]);
    expect(asked).toEqual([]);
  });

  it("serves every name we hold", async () => {
    const held = Object.keys(
      JSON.parse(
        readFileSync(new URL("../frontend/src/lib/pictures-held.json", import.meta.url), "utf8"),
      ),
    );
    const { get } = storage({ names: held });
    expect(held.length).toBeGreaterThan(0);
    for (const name of held) expect((await get(`/${name}`)).status, name).toBe(200);
  });

  it("gives the stored picture for 5 minutes only when a resize fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await storage({ fails: true }).get(`/w800/${PHOTO}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(`stored ${PHOTO}`);
    expect(headers(response)).toMatchObject({
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=300",
    });
  });
});
