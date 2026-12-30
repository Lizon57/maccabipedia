import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { slug } from "./sync/profiles.mjs";
import { batches, clean as cleaned, createWiki, Stopped } from "./sync/wiki.mjs";
import { check, clean, filesOf, planCode, report, send } from "./sync-live-wiki.mjs";

const hash = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");
const jpg = (text) => Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.from(text)]);
const png = (text) => Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.from(text)]);
const quiet = () => {};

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
    for (const season of SEASONS) {
      put(path.join(root, "data", "static", sport, "games", `${season}.json`), []);
    }
  }
  put(files.photos, photos);
  put(files.squads, squads);
  put(files.held, {});
  put(files.choices, { names, photos: picks, squads: choices });
  return root;
}

const listOf = (root, which) => JSON.parse(readFileSync(filesOf(root)[which], "utf8"));

/** A wiki of these players (page ID to `{ photo, foreign }`, in the football table) and files (name
 * to `{ bytes, width?, height?, size?, sends? }`; `sends` is what a download gives, when not them). */
function fakeWiki({ players = {}, files = {} }) {
  const downloads = [];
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
  const answer = (params) => {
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
      return { title: `קובץ:${name}`, ...(files[name] && { imageinfo: [infoOf(name)] }) };
    });
    const normalized = titles.map((from) => ({ from, to: `קובץ:${from.slice(5)}` }));
    return { query: { normalized, pages } };
  };
  const fetch = async (address, { method, headers }) => {
    expect(method).toBe("GET");
    expect(headers["user-agent"]).toBe("maccabipedia-sync/1.0");
    const url = new URL(address);
    if (url.pathname === "/api.php") return Response.json(answer(url.searchParams));
    const name = decodeURIComponent(url.pathname.slice("/images/".length));
    downloads.push(name);
    return new Response(files[name].sends ?? files[name].bytes);
  };
  return { wiki: createWiki({ fetch, sleep: async () => {} }), downloads };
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
      photos: { 802: listed("b-profile.png") },
      squads: { "football-1976-77": listed("football-1976-77-squad.jpg") },
    });
    const kept = [
      "players/profiles/b-profile.png",
      "seasons/squads/football-1976-77-squad.jpg",
      "songs/banner/a.webp",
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
