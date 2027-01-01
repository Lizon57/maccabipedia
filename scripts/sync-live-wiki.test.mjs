import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LIMIT } from "./sync/collectibles.mjs";
import { isWhole, pixelsOf } from "./sync/picture-bytes.mjs";
import { slug } from "./sync/profiles.mjs";
import { batches, clean as cleaned, createWiki, Stopped } from "./sync/wiki.mjs";
import { check, clean, filesOf, main, planCode, report, send } from "./sync-live-wiki.mjs";

const hash = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");
const jpg = (text) => Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.from(text)]);
const png = (text) => Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.from(text)]);
const quiet = () => {};

/** A jpg or png of this many bytes that says it is this wide and high. */
function picture(width, height, length = 100, ending = "jpg") {
  const bytes = Buffer.alloc(length);
  if (ending === "png") {
    bytes.write("89504e470d0a1a0a", "hex");
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    bytes.write("0000000049454e44ae426082", length - 12, "hex");
  } else {
    bytes.write("ffd8ffc0001108", "hex");
    bytes.writeUInt16BE(height, 7);
    bytes.writeUInt16BE(width, 9);
    bytes.write("ffd9", length - 2, "hex");
  }
  return bytes;
}

let tmp;
beforeAll(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), "mp-sync-"));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const SEASONS = ["1935-36", "1939", "1958-60", "1976-77", "1986-87", "1992-93", "2007-08"];

/** A repo of the lists and the data the sync reads. `people`: wiki page ID to our person ID. */
function repo({
  people = {},
  photos = {},
  squads = {},
  names = {},
  picks = {},
  choices = {},
  items = [],
  pictures = {},
  books = [],
  covers = {},
} = {}) {
  const root = mkdtempSync(path.join(tmp, "r-"));
  const files = filesOf(root);
  const put = (file, value) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value));
  };
  for (const sport of ["football", "basketball", "volleyball"]) {
    const profiles = Object.entries(sport === "football" ? people : {}).map(([page, person]) => ({
      wiki_page_id: Number(page),
      person_id: person,
    }));
    put(path.join(root, "data", "static", sport, "profiles.json"), profiles);
    put(path.join(root, "data", "static", sport, "items.json"), sport === "football" ? items : []);
    const library = sport === "football" ? books : [];
    put(path.join(root, "data", "static", sport, "library.json"), library);
    for (const season of SEASONS) {
      put(path.join(root, "data", "static", sport, "games", `${season}.json`), []);
    }
  }
  put(files.photos, photos);
  put(files.squads, squads);
  put(files.collectibles, pictures);
  put(files.library, covers);
  put(files.held, {});
  put(files.choices, { names, photos: picks, squads: choices });
  return root;
}

const listOf = (root, which) => JSON.parse(readFileSync(filesOf(root)[which], "utf8"));

/** A wiki of these players (page ID to `{ photo, foreign }`, in the football table) and files (name
 * to `{ bytes, width?, height?, size?, sends?, id?, copies? }`; `sends` is what a download gives, when
 * not them; `id`, the file's page ID; `copies`, the bytes of its smaller copy by width, where not the
 * usual 100 a pixel, and `copyWidth` a width they wrongly have). */
function fakeWiki({ players = {}, files = {} }) {
  const downloads = [];
  /** The addresses of copies asked for: `[width, IDs]` a request. */
  const asked = [];
  const copyUrl = (width, name) =>
    `https://www.maccabipedia.co.il/images/thumb/${width}/${encodeURIComponent(name)}`;
  const infoOf = (name) => {
    const { bytes, width = 100, height = 200, size = bytes.length } = files[name];
    const mime = bytes[0] === 0xff ? "image/jpeg" : "image/png";
    const url = `https://www.maccabipedia.co.il/images/${encodeURIComponent(name)}`;
    return {
      name: name.replaceAll(" ", "_"),
      url,
      sha1: hash("sha1", bytes),
      size,
      width,
      height,
      mime,
    };
  };
  const byId = (params) => {
    const ids = params.get("pageids").split("|").map(Number);
    const width = Number(params.get("iiurlwidth"));
    if (width) asked.push([width, ids]);
    const pages = ids.map((pageid) => {
      const name = Object.keys(files).find((n) => files[n].id === pageid);
      if (!name) return { pageid, missing: true };
      const info = infoOf(name);
      const copy = width && {
        thumburl: copyUrl(width, name),
        thumbwidth: width,
        thumbheight: Math.round((info.height * width) / info.width),
      };
      return { pageid, imageinfo: [{ ...info, ...copy }] };
    });
    return { query: { pages } };
  };
  const answer = (params) => {
    if (params.has("pageids")) return byId(params);
    if (params.get("action") === "cargoquery") {
      // A player given as a list is a page the wiki stores twice.
      const rows = Object.entries(players).flatMap(([id, stored]) =>
        [stored].flat().map((player) => [id, player]),
      );
      return {
        cargoquery: (params.get("tables") === "Profiles" ? rows : []).map(([id, player]) => ({
          title: {
            id,
            page: `שחקן ${id}`,
            ProfilePicture: player.photo,
            FullForeignName: player.foreign,
          },
        })),
      };
    }
    if (params.get("list") === "allimages") {
      const prefix = params.get("aiprefix");
      return {
        query: {
          allimages: Object.keys(files)
            .filter((n) => n.startsWith(prefix))
            .map(infoOf),
        },
      };
    }
    const titles = params.get("titles").split("|");
    const pages = titles.map((title) => {
      const name = title.slice("File:".length);
      const file = files[name];
      const held = file && { pageid: file.id, imageinfo: [infoOf(name)] };
      return { title: `קובץ:${name}`, ...held };
    });
    const normalized = titles.map((from) => ({ from, to: `קובץ:${from.slice(5)}` }));
    return { query: { normalized, pages } };
  };
  const fetch = async (address, { method, headers }) => {
    expect(method).toBe("GET");
    expect(headers["user-agent"]).toBe("maccabipedia-sync/1.0");
    const url = new URL(address);
    if (url.pathname === "/api.php") return Response.json(answer(url.searchParams));
    const [, copy, rest] = /^\/images\/(?:thumb\/(\d+)\/)?(.*)$/.exec(url.pathname);
    const name = decodeURIComponent(rest);
    const file = files[name];
    if (!copy) {
      downloads.push(name);
      return new Response(file.sends ?? file.bytes);
    }
    const width = Number(copy);
    downloads.push(`${width}/${name}`);
    const height = Math.round(((file.height ?? 200) * width) / (file.width ?? 100));
    const ending = file.bytes[0] === 0xff ? "jpg" : "png";
    const length = file.copies?.[width] ?? width * 100;
    const made = picture(file.copyWidth ?? width, height, length, ending);
    return new Response(file.cut ? made.subarray(0, length - 20) : made);
  };
  return { wiki: createWiki({ fetch, sleep: async () => {} }), downloads, asked };
}

/** A bucket in memory, listed as R2 lists it; `puts` are the writes. */
function fakeBucket(objects = {}, { failsAfter = Number.POSITIVE_INFINITY } = {}) {
  const held = new Map(Object.entries(objects));
  const puts = [];
  const removed = [];
  return {
    held,
    puts,
    removed,
    list: async () =>
      new Map(
        [...held].map(([name, body]) => [name, { bytes: body.length, md5: hash("md5", body) }]),
      ),
    read: async (name) => held.get(name),
    put: async (name, body, { type, sha1, replace }) => {
      if (puts.length >= failsAfter) throw new Error("R2 PUT: 500");
      if (held.has(name) && !replace) throw new Error("R2 PUT: 412");
      puts.push({ name, type, sha1, replace });
      held.set(name, body);
    },
    remove: async (name) => {
      removed.push(name);
      held.delete(name);
    },
  };
}

/** `check` and, agreed to, `send`: what `/sync-live-wiki` does. */
const run = async (root, world, bucket = fakeBucket()) => {
  const code = planCode(await check({ wiki: fakeWiki(world).wiki, bucket, root }));
  const { wiki, downloads } = fakeWiki(world);
  const result = await send({ wiki, code, bucket, root, log: quiet });
  return { ...result, bucket, downloads };
};
const look = (root, world, bucket = fakeBucket()) =>
  check({ wiki: fakeWiki(world).wiki, bucket, root });

describe("names", () => {
  it("are small letters, digits and hyphens; another script's letters are no name", () => {
    expect(slug("Eran Zahavi")).toBe("eran-zahavi");
    expect(slug("Nicolás O'Neal Łukasz Jr.")).toBe("nicolas-oneal-lukasz-jr");
    expect(slug("Avraham (Avi)  Cohen")).toBe("avraham-avi-cohen");
    expect(slug("Владимир")).toBeNull();
    expect(slug("Γιάννης")).toBeNull();
    expect(slug("יוסי")).toBeNull();
    expect(slug("")).toBeNull();
  });

  it("of the wiki are decoded, without invisible marks, `_` a space", () => {
    expect(cleaned("דיאן_ראדוניץ&#39;-פרופיל.jpeg \u200f")).toBe("דיאן ראדוניץ'-פרופיל.jpeg");
  });

  it("of two people get each one's ID, together or the newcomer alone", async () => {
    const files = {
      "a.jpg": { bytes: jpg("a") },
      "b.jpg": { bytes: jpg("b") },
      "c.jpg": { bytes: jpg("c") },
    };
    const root = repo({ people: { 1: 900, 2: 13162, 3: 14000 } });
    const tal = (photo) => ({ photo, foreign: "Tal Ben Haim" });
    await run(root, { players: { 1: tal("a.jpg"), 2: tal("b.jpg") }, files });
    expect(listOf(root, "photos")[900].file).toBe("tal-ben-haim-900-profile.jpg");
    expect(listOf(root, "photos")[13162].file).toBe("tal-ben-haim-13162-profile.jpg");
    await run(root, { players: { 1: tal("a.jpg"), 2: tal("b.jpg"), 3: tal("c.jpg") }, files });
    expect(listOf(root, "photos")[14000].file).toBe("tal-ben-haim-14000-profile.jpg");

    const later = repo({ people: { 1: 900, 3: 14000 } });
    await run(later, { players: { 1: tal("a.jpg") }, files });
    await run(later, { players: { 1: tal("a.jpg"), 3: tal("c.jpg") }, files });
    expect(listOf(later, "photos")[900].file).toBe("tal-ben-haim-profile.jpg");
    expect(listOf(later, "photos")[14000].file).toBe("tal-ben-haim-14000-profile.jpg");
  });

  it("that would meet another's name with its ID wait for a name of their own", async () => {
    const files = {
      "a.jpg": { bytes: jpg("a") },
      "b.jpg": { bytes: jpg("b") },
      "c.jpg": { bytes: jpg("c") },
    };
    const root = repo({ people: { 1: 900, 2: 901, 3: 902 } });
    const dan = (photo, foreign = "Dan") => ({ photo, foreign });
    const two = { 1: dan("a.jpg"), 2: dan("b.jpg") };
    const together = await look(root, { players: { ...two, 3: dan("c.jpg", "Dan 900") }, files });
    expect(together.profiles.new).toHaveLength(2);
    expect(together.profiles.unnamed).toHaveLength(1);
    await run(root, { players: two, files });
    const later = await look(root, { players: { ...two, 3: dan("c.jpg", "Dan 900") }, files });
    expect(later.profiles.new).toEqual([]);
    expect(later.profiles.unnamed.map((item) => item.id)).toEqual([902]);
  });

  it("come from choices.json before the wiki's, and without one nothing is sent", async () => {
    const files = { "a.jpg": { bytes: jpg("a") }, "b.jpg": { bytes: jpg("b") } };
    const players = { 1: { photo: "a.jpg", foreign: "Иван" }, 2: { photo: "b.jpg", foreign: "" } };
    const root = repo({ people: { 1: 901, 2: 902 }, names: { 901: "Ivan" } });
    const plan = await look(root, { players, files });
    expect(plan.profiles.new.map((item) => item.base)).toEqual(["ivan-profile"]);
    expect(plan.profiles.unnamed.map((item) => item.id)).toEqual([902]);
  });
});

describe("check", () => {
  it("tells new, changed, gone, missing and unusable apart, and sends and writes nothing", async () => {
    const files = {
      "new.jpg": { bytes: jpg("new") },
      "changed.jpg": { bytes: jpg("today") },
      "same.jpg": { bytes: jpg("same") },
      "big.jpg": { bytes: jpg("big"), size: 21 * 1024 * 1024 },
      "stranger.jpg": { bytes: jpg("s") },
    };
    const listed = (file, text) => ({ file, wiki: "x.jpg", sha1: hash("sha1", jpg(text)) });
    const root = repo({
      people: { 1: 801, 2: 802, 3: 803, 4: 804, 5: 805, 6: 806, 7: 807 },
      photos: {
        802: listed("b-profile.jpg", "yesterday"),
        803: listed("c-profile.jpg", "same"),
        804: listed("d-profile.jpg", "d"),
      },
    });
    const players = {
      1: { photo: "new.jpg", foreign: "A" },
      2: { photo: "changed.jpg", foreign: "Renamed" },
      3: { photo: "same.jpg", foreign: "C" },
      4: { photo: "ללא תמונה.png", foreign: "D" },
      5: { photo: "nowhere.jpg", foreign: "E" },
      6: { photo: "big.jpg", foreign: "F" },
      99: { photo: "stranger.jpg", foreign: "G" },
    };
    const before = readFileSync(filesOf(root).photos, "utf8");
    const { wiki, downloads } = fakeWiki({ players, files });
    const bucket = fakeBucket({ "players/profiles/c-profile.jpg": jpg("same") });
    const plan = await check({ wiki, bucket, root });
    const { profiles } = plan;
    expect(profiles.new.map((item) => item.id)).toEqual([801]);
    // A changed photo keeps the name it has, whatever the wiki now calls the person.
    expect(profiles.changed.map((item) => item.base)).toEqual(["b-profile"]);
    expect(profiles.gone).toEqual([{ id: 804, file: "d-profile.jpg", lost: true }]);
    expect(profiles.missing.map((item) => item.id)).toEqual([805]);
    expect(profiles.unusable.map((item) => item.why)).toEqual(["over 20 MB"]);
    expect(profiles.unknown.map((item) => item.wiki)).toEqual(["stranger.jpg"]);
    expect(profiles.unchanged.map((item) => item.id)).toEqual([803]);
    expect(report(plan)).toContain("to send: 2 pictures");
    expect(downloads).toEqual([]);
    expect(readFileSync(filesOf(root).photos, "utf8")).toBe(before);
  });

  it("takes a file named by a season of ours, one year or two, and asks about any other and about two of one season", async () => {
    const names = [
      "תמונה קבוצתית 1976-77.jpg",
      "תמונה קבוצתית 1936.jpg",
      "תמונה קבוצתית 1986-87.jpg",
      "תמונת קבוצתית 1986-87.jpg",
      "תמונה קבוצתית 1992-93.jpg",
      "תמונה קבוצתית 1992-93 נוספת.jpg",
      "תמונה קבוצתית 1938-39.jpg",
      "תמונה קבוצתית 1939.jpg",
      "כדורסל - תמונה קבוצתית 1958-60.jpg",
      "כדורעף תמונה קבוצתית 2007-08.jpg",
    ];
    const files = Object.fromEntries(names.map((name) => [name, { bytes: jpg(name) }]));
    const open = await look(repo(), { files });
    const exact = [
      "basketball-1958-60-squad",
      "football-1939-squad",
      "football-1976-77-squad",
      "football-1992-93-squad",
      "volleyball-2007-08-squad",
    ];
    expect(open.squads.new.map((item) => item.base).sort()).toEqual(exact);
    expect(open.squads.choose.map((file) => file.wiki).sort()).toEqual(
      [names[1], names[2], names[3], names[5], names[6]].sort(),
    );

    const choices = {
      [names[1]]: "1935-36",
      [names[2]]: null,
      [names[5]]: "1992-93", // chosen over the file named by the season
      [names[6]]: null,
    };
    const decided = await look(repo({ choices }), { files });
    expect(decided.squads.choose).toEqual([]);
    expect(Object.fromEntries(decided.squads.new.map((item) => [item.key, item.wiki]))).toEqual({
      "basketball-1958-60": names[8],
      "football-1935-36": names[1],
      "football-1939": names[7],
      "football-1976-77": names[0],
      "football-1986-87": names[3],
      "football-1992-93": names[5],
      "volleyball-2007-08": names[9],
    });
  });
});

describe("send", () => {
  const files = {
    "a.jpg": { bytes: png("really a png"), width: 300, height: 200 },
    "b.jpg": { bytes: jpg("b") },
    "תמונה קבוצתית 1976-77.jpg": { bytes: jpg("team") },
  };
  const players = { 1: { photo: "a.jpg", foreign: "A" }, 2: { photo: "b.jpg", foreign: "B" } };
  const people = { 1: 801, 2: 802 };

  it("sends by the file's bytes, lists each, and a second run finds nothing to do", async () => {
    const root = repo({ people });
    const first = await run(root, { players, files });
    expect(first.failures).toEqual([]);
    expect(first.bucket.puts.map((put) => [put.name, put.type, put.replace])).toEqual([
      ["players/profiles/a-profile.png", "image/png", false],
      ["players/profiles/b-profile.jpg", "image/jpeg", false],
      ["seasons/squads/football-1976-77-squad.jpg", "image/jpeg", false],
    ]);
    expect(first.bucket.puts[0].sha1).toBe(hash("sha1", files["a.jpg"].bytes));
    expect(listOf(root, "photos")[801]).toEqual({
      file: "a-profile.png",
      wiki: "a.jpg",
      sha1: hash("sha1", files["a.jpg"].bytes),
      wide: true,
    });
    expect(Object.keys(listOf(root, "squads"))).toEqual(["football-1976-77"]);
    expect(listOf(root, "held")).toHaveProperty(["players/profiles/b-profile.jpg"], 4);
    const second = await run(root, { players, files }, first.bucket);
    expect(second.done).toBe(0);
    expect(second.downloads).toEqual([]);
    expect(first.bucket.puts).toHaveLength(3);
  });

  it("keeps a position written by hand while the picture is the same one", async () => {
    const entry = (file, bytes) => ({
      file,
      sha1: hash("sha1", bytes),
      wide: false,
      position: "50% 60%",
    });
    const tall = { "b.jpg": files["b.jpg"], "c.jpg": { bytes: jpg("c, today") } };
    const root = repo({
      people: { 1: 801, 2: 802 },
      photos: {
        801: entry("b-profile.jpg", tall["b.jpg"].bytes),
        802: entry("c-profile.jpg", jpg("c, yesterday")),
      },
    });
    const named = { 1: { photo: "b.jpg", foreign: "B" }, 2: { photo: "c.jpg", foreign: "C" } };
    expect((await run(root, { players: named, files: tall })).done).toBe(2);
    expect(listOf(root, "photos")[801].position).toBe("50% 60%");
    expect(listOf(root, "photos")[802]).not.toHaveProperty("position");
  });

  it("goes on after it was stopped, and sends nothing twice", async () => {
    const root = repo({ people });
    const bucket = fakeBucket({}, { failsAfter: 1 });
    const stopped = await run(root, { players, files }, bucket);
    expect(stopped.failures).toHaveLength(2);
    // Sent, but stopped before its list was written.
    bucket.held.set("players/profiles/b-profile.jpg", files["b.jpg"].bytes);
    const again = fakeBucket(Object.fromEntries(bucket.held));
    const resumed = await run(root, { players, files }, again);
    expect(resumed.downloads).toEqual(["b.jpg", "תמונה קבוצתית 1976-77.jpg"]);
    expect(again.puts.map((put) => put.name)).toEqual([
      "seasons/squads/football-1976-77-squad.jpg",
    ]);
    expect(Object.keys(listOf(root, "photos"))).toEqual(["801", "802"]);
  });

  it("writes over a name only when a list holds it", async () => {
    const root = repo({ people });
    const bucket = fakeBucket({ "players/profiles/a-profile.png": png("someone else") });
    const { failures } = await run(root, { players, files }, bucket);
    expect(failures.map((f) => f.wiki)).toEqual(["a.jpg"]);
    const changed = { ...files, "b.jpg": { bytes: jpg("a new b") } };
    const next = await run(root, { players, files: changed }, bucket);
    expect(next.bucket.puts.at(-1)).toMatchObject({
      name: "players/profiles/b-profile.jpg",
      replace: true,
    });
  });

  it("sends no download that differs from the wiki's sha1, nor what is no picture", async () => {
    const root = repo({ people });
    const wrong = {
      "a.jpg": { bytes: jpg("a"), sends: jpg("cut off") },
      "b.jpg": { bytes: jpg("b"), sends: Buffer.from("<html>") },
    };
    const notPicture = Buffer.from("plain text");
    wrong["b.jpg"] = { bytes: notPicture };
    const { failures, bucket } = await run(root, { players, files: wrong });
    expect(failures.map((f) => f.why)).toEqual([
      "the download's sha1 differs",
      "the file is not a picture",
    ]);
    expect(bucket.puts).toEqual([]);
    expect(listOf(root, "photos")).toEqual({});
  });
});

describe("a page stored twice", () => {
  const files = { "a.jpg": { bytes: jpg("a") }, "b.jpg": { bytes: jpg("b") } };
  const row = (photo, foreign = "Eli Cohen") => ({ photo, foreign });

  it("is one person: one name without an ID, sent once", async () => {
    const root = repo({ people: { 1: 959 } });
    const world = { players: { 1: [row("a.jpg"), row("a.jpg", "")] }, files };
    const { bucket, failures } = await run(root, world);
    expect(failures).toEqual([]);
    expect(bucket.puts.map((put) => put.name)).toEqual(["players/profiles/eli-cohen-profile.jpg"]);
  });

  it("with two photos waits for a choice, and then holds it", async () => {
    const world = { players: { 1: [row("a.jpg"), row("b.jpg")] }, files };
    const root = repo({ people: { 1: 13800 } });
    const open = await look(root, world);
    expect(open.profiles.choose).toMatchObject([{ id: 13800, wikis: ["a.jpg", "b.jpg"] }]);
    expect(open.profiles.new).toEqual([]);
    expect((await run(root, world)).bucket.puts).toEqual([]);

    const decided = repo({ people: { 1: 13800 }, picks: { 13800: "b.jpg" } });
    const { bucket } = await run(decided, world);
    expect(listOf(decided, "photos")[13800].wiki).toBe("b.jpg");
    expect((await look(decided, world, bucket)).profiles.unchanged).toHaveLength(1);
  });
});

describe("the plan that was agreed to", () => {
  const files = { "a.jpg": { bytes: jpg("a") }, "b.jpg": { bytes: jpg("b") } };
  const players = { 1: { photo: "a.jpg", foreign: "Dan" }, 2: { photo: "b.jpg", foreign: "Dan" } };
  const people = { 1: 801, 2: 802 };

  it("keeps its code half sent, and is refused once the wiki has another", async () => {
    const root = repo({ people });
    const code = planCode(await look(root, { players, files }));
    const bucket = fakeBucket({}, { failsAfter: 1 });
    const go = (world, into) =>
      send({ wiki: fakeWiki(world).wiki, code, bucket: into, root, log: quiet });
    await go({ players, files }, bucket);
    expect(planCode(await look(root, { players, files }, bucket))).toBe(code);

    const rest = fakeBucket(Object.fromEntries(bucket.held));
    const changed = { ...files, "b.jpg": { bytes: jpg("another") } };
    await expect(go({ players, files: changed }, rest)).rejects.toThrow("agreed");
    expect(rest.puts).toEqual([]);
    expect((await go({ players, files }, rest)).done).toBe(1);
  });
});

describe("what the bucket holds", () => {
  const files = { "a.jpg": { bytes: jpg("a") } };
  const players = { 1: { photo: "a.jpg", foreign: "A" } };

  it("is listed again from the bucket by every send, over a cut list too", async () => {
    const root = repo({ people: { 1: 801 } });
    const { bucket } = await run(root, { players, files });
    writeFileSync(filesOf(root).held, '{ "cut');
    bucket.held.set("songs/a.webp", Buffer.from("12"));
    expect((await run(root, { players, files }, bucket)).done).toBe(0);
    expect(listOf(root, "held")).toEqual({
      "players/profiles/a-profile.jpg": 4,
      "songs/a.webp": 2,
    });
  });

  it("is checked: a listed picture the bucket lacks is told and sent again", async () => {
    const root = repo({ people: { 1: 801 } });
    await run(root, { players, files });
    const empty = fakeBucket();
    const plan = await look(root, { players, files }, empty);
    expect(plan.profiles.lacking.map((item) => item.base)).toEqual(["a-profile"]);
    expect(report(plan)).toContain("listed but not in the bucket");
    expect((await run(root, { players, files }, empty)).done).toBe(1);
  });

  it("takes a picture that turns png and back to jpg, with no clean between", async () => {
    const root = repo({ people: { 1: 801 } });
    const of = (bytes) => ({ players, files: { "a.jpg": { bytes } } });
    const { bucket } = await run(root, of(jpg("one")));
    await run(root, of(png("two")), bucket);
    const back = await run(root, of(jpg("three")), bucket);
    expect(back.failures).toEqual([]);
    expect(listOf(root, "photos")[801].file).toBe("a-profile.jpg");
    expect(bucket.held.get("players/profiles/a-profile.jpg")).toEqual(jpg("three"));
  });

  it("is changed by one send or clean at a time; a dead one's lock is taken", async () => {
    const root = repo({ people: { 1: 801 } });
    const lock = path.join(root, ".gate", "sync.lock");
    mkdirSync(path.dirname(lock), { recursive: true });
    writeFileSync(lock, String(process.pid));
    await expect(run(root, { players, files })).rejects.toThrow("another send or clean");
    await expect(clean({ bucket: fakeBucket(), root, log: quiet })).rejects.toThrow("another");
    writeFileSync(lock, "999999999");
    expect((await run(root, { players, files })).done).toBe(1);
  });
});

describe("the wiki's text", () => {
  it("loses control characters and codes that are no character", () => {
    expect(cleaned("a&#0;b&#x1b;[2J&#1114112;&#xd800;c\u0007\td")).toBe("ab[2Jc d");
  });
});

describe("the wiki", () => {
  it("is asked a second apart, and three failures in a row stop the run", async () => {
    const waits = [];
    let calls = 0;
    const wiki = createWiki({
      fetch: async () => {
        calls += 1;
        return new Response("no", { status: 503 });
      },
      sleep: async (ms) => waits.push(ms),
    });
    await expect(wiki.cargo("Profiles", "a")).rejects.toThrow(Stopped);
    expect(calls).toBe(3);
    expect(waits.filter((ms) => ms === 1000)).toHaveLength(2);
  });

  it("is given no address but its own for a file", async () => {
    await expect(createWiki().download("https://elsewhere.test/a.jpg")).rejects.toThrow(
      "not a file of the wiki",
    );
  });

  it("is asked about at most 50 titles and 7 KB at once", () => {
    const short = Array.from({ length: 120 }, (_, i) => `File:${i}.jpg`);
    expect(batches(short).map((group) => group.length)).toEqual([50, 50, 20]);
    const long = Array.from({ length: 50 }, () => `File:${"א".repeat(40)}.jpg`);
    for (const group of batches(long)) {
      expect(encodeURIComponent(group.join("|")).length).toBeLessThanOrEqual(7000);
    }
    expect(batches(long).flat()).toEqual(long);
  });
});

describe("clean", () => {
  const listed = (file) => ({ file, sha1: "1".repeat(40) });
  const world = () => {
    const root = repo({
      pictures: { 5: { file: "5-aaaaaaaa.jpg", width: 900, height: 500 } },
      photos: { 802: listed("b-profile.png") },
      squads: { "football-1976-77": listed("football-1976-77-squad.jpg") },
      covers: { 9: { file: "9-aaaaaaaa.jpg", width: 300, height: 400 } },
    });
    const kept = [
      "players/profiles/b-profile.png",
      "seasons/squads/football-1976-77-squad.jpg",
      "songs/banner/a.webp",
      "collectibles/5-aaaaaaaa.jpg",
      "collectibles/small/5-aaaaaaaa.jpg",
      "library/banner/collage.webp",
      "library/covers/9-aaaaaaaa.jpg",
    ];
    const old = [
      "players/profiles/a-profile.webp",
      "players/profiles/b-profile.jpg",
      "seasons/squads/football-1976-77.jpg",
    ];
    const bucket = fakeBucket(
      Object.fromEntries([...kept, ...old].map((name) => [name, jpg("x")])),
    );
    const shownFile = path.join(root, "shown.json");
    const go = (options) => clean({ bucket, root, shownFile, log: quiet, ...options });
    return { root, kept, old, bucket, go };
  };
  const sorted = (names) => [...names].sort();

  it("deletes with send only what it showed, and only what is still unnamed", async () => {
    const { root, old, bucket, go } = world();
    await expect(go({ send: true })).rejects.toThrow("run clean first");
    expect(sorted(await go())).toEqual(sorted(old));
    expect(bucket.removed).toEqual([]);
    // Since it showed them: one is named again, and a new one is unnamed.
    const photos = listOf(root, "photos");
    photos[803] = listed("b-profile.jpg");
    writeFileSync(filesOf(root).photos, JSON.stringify(photos));
    bucket.held.set("players/profiles/late-profile.jpg", jpg("x"));
    await go({ send: true });
    expect(sorted(bucket.removed)).toEqual(sorted([old[0], old[2]]));
    expect(listOf(root, "held")).not.toHaveProperty([old[0]]);
  });

  it("counts each kind against its own list: a long one hides no cut short one", async () => {
    const { root, bucket, go } = world();
    const long = Object.fromEntries(
      Array.from({ length: 400 }, (_, i) => [i, { file: `${i}-a.jpg`, width: 300, height: 200 }]),
    );
    writeFileSync(filesOf(root).collectibles, JSON.stringify(long));
    for (let i = 0; i < 30; i++) bucket.held.set(`players/profiles/x${i}.jpg`, jpg("x"));
    const shown = await go();
    await expect(go({ send: true })).rejects.toThrow("of profiles, and 1 are listed");
    expect(bucket.removed).toEqual([]);
    await go({ send: true, count: shown.length });
    expect(bucket.removed).toHaveLength(shown.length);
  });

  it("takes no --kind", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(quiet);
    expect(await main(["clean", "--send", "--kind", "collectibles"])).toBe(2);
    expect(said).toHaveBeenCalledWith(expect.stringContaining("clean takes no --kind"));
  });

  it("refuses an empty list or many pictures, unless told the exact count", async () => {
    const { root, bucket, go } = world();
    writeFileSync(filesOf(root).photos, "{}");
    const shown = await go();
    await expect(go({ send: true })).rejects.toThrow("a list is empty");
    await expect(go({ send: true, count: shown.length - 1 })).rejects.toThrow("--count");
    expect(bucket.removed).toEqual([]);
    await go({ send: true, count: shown.length });
    expect(bucket.removed).toHaveLength(shown.length);

    const many = world();
    for (let i = 0; i < 30; i++) many.bucket.held.set(`players/profiles/x${i}.jpg`, jpg("x"));
    await many.go();
    await expect(many.go({ send: true })).rejects.toThrow("--count 33");
    expect(many.bucket.removed).toEqual([]);
  });
});

describe("tickets, season cards and posters", () => {
  const ID = { huge: 11, tall: 12, narrow: 13, flat: 14, little: 15, middle: 16 };
  const kb = (n) => n * 1000;
  const file = (id, width, height, size, more = {}) => ({
    id,
    width,
    height,
    bytes: picture(width, height, kb(size), more.ending),
    ...more,
  });
  /** The shapes measured on the wiki, in KB. */
  const files = {
    "huge.jpg": file(ID.huge, 3920, 2704, 6417, { copies: { 2000: kb(600), 1600: kb(191) } }),
    "tall.jpg": file(ID.tall, 1854, 3595, 1443, {
      copies: { 1600: kb(764), 1280: kb(519), 1000: kb(340) },
    }),
    "narrow.jpg": file(ID.narrow, 738, 1500, 562, { copies: { 640: kb(430) } }),
    "flat.png": file(ID.flat, 1910, 1105, 2530, {
      ending: "png",
      copies: { 1600: kb(1700), 1280: kb(1100), 1000: kb(733), 640: kb(334) },
    }),
    "little.jpg": file(ID.little, 600, 400, 70),
    "middle.jpg": file(ID.middle, 1000, 600, 500),
  };
  const item = (id, name, kind = "ticket") => ({
    kind,
    files: [{ wiki_page_id: id, wiki_page_name: `קובץ:${name}` }],
  });
  const itemsOf = (wikiFiles) => [
    ...Object.entries(wikiFiles).map(([name, { id }]) => item(id, name)),
    item(99, "program.jpg", "program"),
  ];
  const world = (more) => repo({ items: itemsOf(files), ...more });
  const nameOf = (name, wikiFiles = files) => {
    const { id, bytes } = wikiFiles[name];
    return `${id}-${hash("sha1", bytes).slice(0, 8)}.${name.split(".")[1]}`;
  };
  const go = async (root, wikiFiles = files, bucket = fakeBucket(), more = {}) => {
    const only = "collectibles";
    const first = fakeWiki({ files: wikiFiles });
    const code = planCode(await check({ wiki: first.wiki, bucket, root, only }));
    const { wiki, downloads, asked } = fakeWiki({ files: wikiFiles });
    const lines = [];
    const log = (line) => lines.push(line);
    const result = await send({ wiki, code, only, bucket, root, log, ...more });
    return { ...result, code, bucket, downloads, asked, lines };
  };

  it("stores each at 500 KB at most, the widest such copy, and a small one of a wider one", async () => {
    const root = world();
    const { bucket, failures, downloads, asked, lines } = await go(root);
    expect(failures).toEqual([]);
    const stored = (name) => {
      const held = [`collectibles/${nameOf(name)}`, `collectibles/small/${nameOf(name)}`];
      return held.map((n) => bucket.held.get(n)).map((b) => b && [pixelsOf(b).width, b.length]);
    };
    expect(stored("huge.jpg")).toEqual([
      [1600, kb(191)],
      [640, 64000],
    ]);
    expect(stored("tall.jpg")).toEqual([
      [1000, kb(340)],
      [640, 64000],
    ]);
    expect(stored("narrow.jpg")).toEqual([[640, kb(430)], undefined]);
    expect(stored("flat.png")).toEqual([[640, kb(334)], undefined]);
    expect(stored("little.jpg")).toEqual([[600, kb(70)], undefined]);
    expect(stored("middle.jpg")).toEqual([
      [1000, LIMIT],
      [640, 64000],
    ]);
    expect(Math.max(...[...bucket.held.values()].map((body) => body.length))).toBe(LIMIT);
    expect(listOf(root, "collectibles")[ID.tall]).toEqual({
      file: nameOf("tall.jpg"),
      width: 1000,
      height: Math.round((3595 * 1000) / 1854),
    });
    expect(Object.keys(listOf(root, "collectibles"))).toHaveLength(6);
    expect(listOf(root, "held")).toHaveProperty(
      [`collectibles/small/${nameOf("huge.jpg")}`],
      64000,
    );
    expect(bucket.puts.every((put) => !put.replace)).toBe(true);
    // The large one first, then the small one; no copy that the rule does not need is asked for.
    expect(bucket.puts[1].name).toBe(`collectibles/small/${bucket.puts[0].name.split("/")[1]}`);
    expect(downloads.filter((d) => d.endsWith("narrow.jpg"))).toEqual(["640/narrow.jpg"]);
    expect(downloads).not.toContain("huge.jpg");
    const wanted = (width) =>
      asked
        .filter(([w]) => w === width)
        .flatMap(([, ids]) => ids)
        .sort();
    expect(wanted(2000)).toEqual([ID.huge]);
    expect(wanted(1280)).toEqual([ID.tall, ID.flat]);
    expect(wanted(480)).toEqual([]);
    expect(wanted(640)).toEqual([ID.huge, ID.tall, ID.narrow, ID.flat, ID.middle]);
    // The 640 ones are asked in one request.
    expect(asked.filter(([w]) => w === 640)).toHaveLength(1);
    expect(lines.at(-1)).toMatch(/^\d+\.\d s and \d+\.\d\d MB a picture; 0 left, about 0 min$/);

    const again = await go(root, files, bucket);
    expect(again.done).toBe(0);
    expect(again.downloads).toEqual([]);
  });

  it("check asks for no copy and no picture, and tells what cannot be sent and what is not there", async () => {
    const more = { "thin.jpg": file(21, 470, 2000, 600) };
    const root = repo({ items: [...itemsOf(more), item(22, "nowhere.jpg", "season_card")] });
    const { wiki, downloads, asked } = fakeWiki({ files: more });
    const plan = await check({ wiki, bucket: fakeBucket(), root, only: "collectibles" });
    expect(Object.keys(plan)).toEqual(["collectibles"]);
    expect(plan.collectibles.unusable.map((i) => i.key)).toEqual([21]);
    expect(plan.collectibles.missing.map((i) => i.key)).toEqual([22]);
    expect(report(plan)).toContain("1 cannot be sent");
    expect([...downloads, ...asked]).toEqual([]);
  });

  it("gives a changed picture a new name, keeps a gone one, and clean deletes what no entry names", async () => {
    const root = world();
    const { bucket } = await go(root);
    const old = nameOf("huge.jpg");
    const changed = {
      ...files,
      "huge.jpg": { ...files["huge.jpg"], bytes: picture(3920, 2704, kb(6000)) },
    };
    delete changed["little.jpg"];
    const plan = await look(root, { files: changed }, bucket);
    expect(plan.collectibles.changed.map((i) => i.key)).toEqual([ID.huge]);
    expect(plan.collectibles.gone).toEqual([
      { key: ID.little, file: nameOf("little.jpg"), lost: false },
    ]);
    expect((await go(root, changed, bucket)).done).toBe(1);
    expect(listOf(root, "collectibles")[ID.huge].file).toBe(nameOf("huge.jpg", changed));
    expect(listOf(root, "collectibles")).toHaveProperty([String(ID.little)]);
    expect(bucket.held.has(`collectibles/${old}`)).toBe(true);
    // The other kinds' lists are not empty, as on the site.
    writeFileSync(filesOf(root).photos, JSON.stringify({ 1: { file: "a.jpg" } }));
    writeFileSync(filesOf(root).squads, JSON.stringify({ a: { file: "a.jpg" } }));
    const cover = { file: "9-a.jpg", width: 300, height: 400 };
    writeFileSync(filesOf(root).library, JSON.stringify({ 9: cover }));
    const shownFile = path.join(root, "shown.json");
    const doomed = await clean({ bucket, root, shownFile, log: quiet });
    expect(doomed.sort()).toEqual([`collectibles/${old}`, `collectibles/small/${old}`]);
  });

  it("sends again only the size the bucket lacks", async () => {
    const root = world();
    const { bucket } = await go(root);
    bucket.held.delete(`collectibles/small/${nameOf("tall.jpg")}`);
    const again = await go(root, files, bucket);
    expect(again.done).toBe(1);
    expect(again.downloads).toEqual(["640/tall.jpg"]);
  });

  it("goes on after it was stopped between the two sizes: the large one is not asked for again", async () => {
    const one = { "tall.jpg": files["tall.jpg"] };
    const root = repo({ items: itemsOf(one) });
    const first = await go(root, one, fakeBucket({}, { failsAfter: 1 }));
    expect(first.failures).toHaveLength(1);
    expect(listOf(root, "collectibles")).toEqual({});
    const resumed = await go(root, one, fakeBucket(Object.fromEntries(first.bucket.held)));
    expect(resumed.downloads).toEqual(["640/tall.jpg"]);
    expect(listOf(root, "collectibles")[ID.tall]).toMatchObject({ width: 1000 });
  });

  it("stores nothing with no copy under 500 KB, nor a copy of another width than the wiki said", async () => {
    const heavy = { 640: kb(900), 480: kb(600) };
    const wrong = {
      "heavy.jpg": file(31, 700, 900, 800, { copies: heavy }),
      "odd.jpg": file(32, 700, 900, 800, { copyWidth: 500 }),
    };
    const { failures, bucket } = await go(repo({ items: itemsOf(wrong) }), wrong);
    expect(failures.map((f) => f.why)).toEqual([
      "no copy of it is 500 KB or less",
      "the 640 wide copy is not 640 px wide",
    ]);
    expect(bucket.puts).toEqual([]);
  });

  it("stores no copy that was cut short, jpg or png, and takes a jpg padded after its end", async () => {
    const wrong = {
      "cut.jpg": file(41, 900, 600, 800, { cut: true }),
      "cut.png": file(42, 900, 600, 800, { cut: true, ending: "png" }),
    };
    const { failures, bucket } = await go(repo({ items: itemsOf(wrong) }), wrong);
    expect(failures.map((f) => f.why)).toEqual([
      "the 640 wide copy is cut short",
      "the 640 wide copy is cut short",
    ]);
    expect(bucket.puts).toEqual([]);
    expect(isWhole(Buffer.concat([picture(10, 10), Buffer.alloc(3)]))).toBe(true);
  });

  it("sends those named first, and the rest with the same code", async () => {
    const root = world();
    const ids = [String(ID.little), String(ID.middle), "7"];
    const first = await go(root, files, fakeBucket(), { ids });
    expect(first.done).toBe(2);
    expect(first.lines[0]).toBe("not waiting to be sent: 7");
    expect(first.lines.at(-1)).toContain("4 left");
    const { wiki } = fakeWiki({ files });
    const { bucket, code } = first;
    const rest = await send({ wiki, code, only: "collectibles", bucket, root, log: quiet });
    expect(rest.done).toBe(4);
  });

  it("has a code of its own: one of another kind's changes does not refuse it", async () => {
    const both = { ...files, "a.jpg": { bytes: jpg("a") } };
    const players = { 1: { photo: "a.jpg", foreign: "A" } };
    const root = world({ people: { 1: 801 } });
    const codeOf = async (only) =>
      planCode(
        await check({
          wiki: fakeWiki({ players, files: both }).wiki,
          bucket: fakeBucket(),
          root,
          only,
        }),
      );
    const own = await codeOf("collectibles");
    expect(own).not.toBe(await codeOf());
    const { wiki } = fakeWiki({ players, files: both });
    await expect(send({ wiki, code: own, bucket: fakeBucket(), root, log: quiet })).rejects.toThrow(
      "agreed",
    );
    vi.spyOn(console, "error").mockImplementation(quiet);
    expect(await main(["send", "--plan", own, "--ids", "11"])).toBe(2);
    expect(await main(["check", "--kind", "posters"])).toBe(2);
  });

  it("writes the lists every 25 pictures and at the end", async () => {
    const many = Object.fromEntries(
      Array.from({ length: 27 }, (_, i) => [`${i}.jpg`, file(100 + i, 300, 200, 1)]),
    );
    const root = repo({ items: itemsOf(many) });
    const bucket = fakeBucket();
    const listed = [];
    const put = bucket.put;
    bucket.put = async (...args) => {
      listed.push(Object.keys(listOf(root, "collectibles")).length);
      await put(...args);
    };
    await go(root, many, bucket);
    expect([listed[24], listed[25], listed[26]]).toEqual([0, 25, 25]);
    expect(Object.keys(listOf(root, "collectibles"))).toHaveLength(27);
  });
});

describe("the library's covers", () => {
  const files = {
    "wide.jpg": {
      id: 501,
      width: 3500,
      height: 2400,
      bytes: picture(3500, 2400, 9_400_000),
      copies: { 2000: 400_000 },
    },
    "thin.jpeg": { id: 502, width: 228, height: 400, bytes: picture(228, 400, 20_000) },
  };
  const book = (id, image) => ({ wiki_page_id: id, kind: "book", image });

  it("go by the item's page ID into a folder of their own, the copies asked by the file's", async () => {
    const root = repo({
      books: [book(37751, "wide.jpg"), book(37757, "thin.jpeg"), book(5, "nowhere.jpg")],
    });
    const bucket = fakeBucket();
    const only = "library";
    const plan = await check({ wiki: fakeWiki({ files }).wiki, bucket, root, only });
    expect(plan.library.new.map((i) => i.key)).toEqual([37751, 37757]);
    expect(plan.library.missing.map((i) => i.key)).toEqual([5]);
    const { wiki, asked } = fakeWiki({ files });
    const code = planCode(plan);
    const sent = await send({ wiki, code, only, bucket, root, log: quiet });
    expect(sent.failures).toEqual([]);
    expect(asked).toEqual([
      [2000, [501]],
      [640, [501]],
    ]);
    const name = (id, file) => `${id}-${hash("sha1", files[file].bytes).slice(0, 8)}.jpg`;
    expect([...bucket.held.keys()].sort()).toEqual([
      `library/covers/${name(37751, "wide.jpg")}`,
      `library/covers/${name(37757, "thin.jpeg")}`,
      `library/covers/small/${name(37751, "wide.jpg")}`,
    ]);
    expect(Object.keys(listOf(root, "library"))).toEqual(["37751", "37757"]);
  });
});
