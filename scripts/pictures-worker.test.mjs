import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import worker from "./pictures-worker.mjs";

const KEPT = "public, max-age=2592000, stale-while-revalidate=31536000";
const PHOTO = "players/banner/a.jpg";
const STILL = "songs/stills/b.jpg";
const PROFILE = "players/profiles/a-profile.jpg";
const SQUAD = "seasons/squads/football-1976-77-squad.jpg";
const SHA1 = "0123456789abcdef0123456789abcdef01234567";
const V = "?v=01234567";

/** A bucket of two pictures, and a resize that answers with its width, or fails. */
function storage({
  fails = false,
  names = [PHOTO, STILL, PROFILE, SQUAD],
  sha1 = () => SHA1,
} = {}) {
  const asked = [];
  const looked = [];
  const env = {
    BUCKET: {
      get: async (name) => {
        looked.push(name);
        return names.includes(name)
          ? {
              body: `stored ${name}`,
              httpMetadata: { contentType: "image/jpeg" },
              customMetadata: { sha1: sha1(name) },
            }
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

  it("makes a squad photo at the banner's widths and 480, a player's at 320 or square round the face", async () => {
    const { asked, get } = storage();
    for (const address of [
      `/w800/${SQUAD}`,
      `/w480/${SQUAD}`,
      `/w320/${PROFILE}`,
      `/face320/${PROFILE}`,
    ]) {
      expect((await get(address + V)).status, address).toBe(200);
    }
    expect(asked).toEqual([
      { width: 800, fit: "scale-down", format: "image/webp", quality: 75 },
      { width: 480, fit: "scale-down", format: "image/webp", quality: 75 },
      { width: 320, fit: "scale-down", format: "image/webp", quality: 80 },
      { width: 320, height: 320, fit: "cover", gravity: "face", format: "image/webp", quality: 80 },
    ]);
  });

  it("sends a missing or old v of a synced picture to the right one, before any resize", async () => {
    const { asked, get } = storage();
    for (const path of [
      `/${PROFILE}`,
      `/w320/${PROFILE}`,
      `/face320/${PROFILE}`,
      `/w1280/${SQUAD}`,
    ]) {
      for (const query of ["", "?v=89abcdef", "?v=", "?v=0123456789"]) {
        const response = await get(path + query);
        expect(response.status, path + query).toBe(302);
        expect(headers(response)).toEqual({
          location: `http://pictures.test${path}${V}`,
          "cache-control": "no-store",
        });
      }
    }
    expect(asked).toEqual([]);
  });

  it("serves a changed picture at the same name under its new v, and no longer under the old", async () => {
    let stored = SHA1;
    const { get } = storage({ sha1: () => stored });
    expect((await get(`/${PROFILE}${V}`)).status).toBe(200);
    stored = "89abcdef0000000000000000000000000000000a";
    expect((await get(`/${PROFILE}?v=89abcdef`)).status).toBe(200);
    const old = await get(`/${PROFILE}${V}`);
    expect(old.headers.get("location")).toBe(`http://pictures.test/${PROFILE}?v=89abcdef`);
  });

  it("gives no synced picture that was stored without its sha1", async () => {
    const { get } = storage({ sha1: () => undefined });
    expect((await get(`/${PROFILE}`)).status).toBe(404);
  });

  it("answers 404, not kept, and resizes nothing, for what is none of ours", async () => {
    const { asked, get } = storage();
    for (const address of [
      `/w999/${PHOTO}`,
      `/w801/${PHOTO}`,
      `/w800/${STILL}`, // no banner photo
      `/w320/${PHOTO}${V}`, // a width of another folder
      `/w320/${SQUAD}${V}`,
      `/w480/${PHOTO}`, // a width of squads only
      `/w800/${PROFILE}${V}`,
      `/face800/${SQUAD}${V}`,
      `/face320/${PHOTO}`,
      "/face320/songs/stills/b.jpg",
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
      `/${PROFILE}${V}&x=1`,
      `/${PROFILE}?x=1`,
      `/face0320/${PROFILE}`,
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

  it("serves a ticket's picture in both sizes as stored, under its name alone", async () => {
    const names = ["collectibles/4669-0123abcd.jpg", "collectibles/small/4669-0123abcd.jpg"];
    const { asked, get } = storage({ names });
    for (const name of names) {
      const response = await get(`/${name}`);
      expect(await response.text(), name).toBe(`stored ${name}`);
      expect(response.headers.get("cache-control")).toBe(KEPT);
      expect((await get(`/${name}${V}`)).status, name).toBe(404);
      expect((await get(`/w320/${name}`)).status, name).toBe(404);
    }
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
    for (const name of held) {
      const synced = /^(players\/profiles|seasons\/squads)\//.test(name);
      expect((await get(`/${name}${synced ? V : ""}`)).status, name).toBe(200);
    }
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
