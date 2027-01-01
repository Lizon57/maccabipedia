// Reading the live wiki for the sync (T141): `api.php` and the picture files, GET only, one request at
// a time, a second apart. Three failures in a row stop the run.

const HOST = "www.maccabipedia.co.il";
export const API = `https://${HOST}/api.php`;
const USER_AGENT = "maccabipedia-sync/1.0";
const PAUSE = 1000;
const TRIES = 3;
/** The API's own limits for a reader: rows of a list or of Cargo, titles of one request. */
const ROWS = 500;
const TITLES = 50;
/** Half the address a server takes: Hebrew titles are long once encoded. */
const ADDRESS_BYTES = 7000;

/** The wiki keeps failing: nothing more is asked of it. */
export class Stopped extends Error {}

const NAMED = { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", nbsp: " " };

/** A value of the wiki as written: entities decoded, `_` a space, no invisible mark or control
 * character; a code that is no character is dropped. */
export function clean(text) {
  return String(text ?? "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
      if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? whole;
      const hex = code[1].toLowerCase() === "x";
      const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      const possible = point <= 0x10ffff && (point < 0xd800 || point > 0xdfff);
      return possible ? String.fromCodePoint(point) : "";
    })
    .replace(/\p{Cf}/gu, "")
    .replace(/[_\s]+/g, " ")
    .replace(/\p{Cc}/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** `titles` in groups that fit one request. */
export function batches(titles) {
  const groups = [];
  let size = 0;
  for (const title of titles) {
    const bytes = encodeURIComponent(`|${title}`).length;
    const last = groups.at(-1);
    if (last && last.length < TITLES && size + bytes <= ADDRESS_BYTES) {
      last.push(title);
      size += bytes;
    } else {
      groups.push([title]);
      size = bytes;
    }
  }
  return groups;
}

export function createWiki({
  fetch = globalThis.fetch,
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
} = {}) {
  let made = 0;
  let failed = 0;

  async function get(url, read) {
    if (made++) await sleep(PAUSE);
    try {
      const response = await fetch(url, { method: "GET", headers: { "user-agent": USER_AGENT } });
      if (!response.ok) throw new Error(`the wiki answered ${response.status}`);
      const answer = await read(response);
      failed = 0;
      return answer;
    } catch (error) {
      failed += 1;
      if (failed >= TRIES) {
        throw new Stopped(`the wiki failed ${TRIES} times in a row, last: ${error.message}`);
      }
      throw error;
    }
  }

  /** One `api.php` answer, asked again until it comes or the run stops. */
  async function ask(params) {
    const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
    for (;;) {
      try {
        return await get(`${API}?${query}`, async (response) => {
          const data = await response.json();
          if (data.error || !(data.query || data.cargoquery)) {
            throw new Error(`the wiki refused: ${data.error?.info ?? "an unknown answer"}`);
          }
          return data;
        });
      } catch (error) {
        if (error instanceof Stopped) throw error;
        await sleep(PAUSE * 3);
      }
    }
  }

  /** Every row of a Cargo table. */
  async function cargo(table, fields) {
    const rows = [];
    for (;;) {
      const data = await ask({
        action: "cargoquery",
        tables: table,
        fields,
        order_by: "_pageID",
        limit: String(ROWS),
        offset: String(rows.length),
      });
      rows.push(...data.cargoquery.map((row) => row.title));
      if (data.cargoquery.length < ROWS) return rows;
    }
  }

  /** Every file whose name starts with `prefix`. */
  async function filesByPrefix(prefix) {
    const found = [];
    let next = {};
    do {
      const data = await ask({
        action: "query",
        list: "allimages",
        aiprefix: prefix,
        aiprop: "url|sha1|size|mime",
        ailimit: String(ROWS),
        ...next,
      });
      found.push(...data.query.allimages);
      next = data.continue;
    } while (next);
    return found;
  }

  /** What the wiki holds of each file name: name to its `imageinfo` and the page ID of the file
   * (`pageid`), absent when it has no such file. */
  async function files(names) {
    const found = new Map();
    const titles = [...new Set(names)].map((name) => `File:${name}`);
    for (const group of batches(titles)) {
      const { query } = await ask({
        action: "query",
        prop: "imageinfo",
        iiprop: "url|sha1|size|mime",
        redirects: "1",
        titles: group.join("|"),
      });
      // The wiki answers under its own spelling of a title: follow it from ours.
      const renamed = (list) => new Map((list ?? []).map(({ from, to }) => [from, to]));
      const [normal, redirected] = [renamed(query.normalized), renamed(query.redirects)];
      const pages = new Map((query.pages ?? []).map((page) => [page.title, page]));
      for (const title of group) {
        const written = normal.get(title) ?? title;
        const page = pages.get(redirected.get(written) ?? written);
        const info = page?.imageinfo?.[0];
        if (info) found.set(title.slice("File:".length), { ...info, pageid: page.pageid });
      }
    }
    return found;
  }

  /** `imageinfo` of files by their page IDs: ID to it, absent for a page that is no file. */
  async function byId(ids, params) {
    const found = new Map();
    for (let at = 0; at < ids.length; at += TITLES) {
      let next = {};
      do {
        const data = await ask({
          action: "query",
          prop: "imageinfo",
          pageids: ids.slice(at, at + TITLES).join("|"),
          ...params,
          ...next,
        });
        for (const page of data.query.pages ?? []) {
          if (page.imageinfo?.[0]) found.set(page.pageid, page.imageinfo[0]);
        }
        next = data.continue;
      } while (next);
    }
    return found;
  }

  /** What the wiki holds of each file, by page ID: a file renamed keeps it. */
  const filesById = (ids) => byId(ids, { iiprop: "url|sha1|size|mime" });

  /** The wiki's own copy of each file at `width`: ID to `{ url, width, height }`. Ask only for a
   * width narrower than the file, else the answer is the file itself. */
  async function thumbs(ids, width) {
    const found = await byId(ids, { iiprop: "url", iiurlwidth: String(width) });
    return new Map(
      [...found]
        .filter(([, info]) => info.thumburl)
        .map(([id, info]) => [
          id,
          { url: info.thumburl, width: info.thumbwidth, height: info.thumbheight },
        ]),
    );
  }

  /** A file's bytes. One failed download is the caller's to report; the third in a row stops. */
  async function download(url) {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:" || hostname !== HOST)
      throw new Error(`not a file of the wiki: ${url}`);
    return get(url, async (response) => Buffer.from(await response.arrayBuffer()));
  }

  return { cargo, filesByPrefix, files, filesById, thumbs, download };
}
