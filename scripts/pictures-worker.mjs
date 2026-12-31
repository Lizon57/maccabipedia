// The Worker that serves our pictures from their private bucket (T53). `pictures.mjs deploy` sends
// this file as it is, so it imports nothing.
//
//   /<name>                                    the picture as stored
//   /w800|w1080|w1280/<a banner or squad>      at that width, made by Cloudflare Images
//   /w480/seasons/squads/<file>                a squad photo on a phone's card (T143)
//   /w320/players/profiles/<file>              a player's photo at its one width
//   /face320/players/profiles/<file>           a square cut round the face, of a wide photo
//
// A synced picture (`players/profiles/`, `seasons/squads/`, T141) keeps its name when the wiki's
// photo changes (D158), so each of its addresses ends with `?v=<first 8 of its sha1>`; a missing or
// old `v` is sent on to the right one, before any resize.
//
// Only our sizes, and only a picture that is in the bucket, reach a resize: each new pair of the two
// counts against the 5,000 free ones of a month. And each has one address, written exactly so: any
// other spelling of it, or another query, is a 404, so nobody runs the resizer again by asking
// differently.

/** Our widths of a banner or squad photo, each with the WebP quality that keeps it no heavier than
 * the file we had in `public/` (measured 2026-12-29: at 75 Cloudflare's 1080 was up to a quarter
 * heavier). */
const WIDE = new Map([
  [800, 75],
  [1080, 55],
  [1280, 75],
]);
const SQUAD = new Map([[480, 75], ...WIDE]);
const PROFILE = new Map([[320, 80]]);
const KEPT = "public, max-age=2592000, stale-while-revalidate=31536000";
/** A failed resize gives the stored picture, and is soon asked again. */
const KEPT_BRIEFLY = "public, max-age=300";

function notFound() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

function picture(body, type, cache) {
  return new Response(body, {
    headers: { "Content-Type": type, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" },
  });
}

/** `/<name>`, `/w<width>/<name>` or `/face<side>/<name>`, nothing encoded: our names need none. */
const ADDRESS = /^\/(?:(w|face)([1-9]\d*)\/)?((?:[\w-]+\/)*[\w-]+\.\w+)$/;
const VERSION = /^(?:\?v=[\w-]*)?$/;

/** The transform an address of a resized picture asks for, or null when it is none of ours. */
function sizeOf(kind, size, name) {
  const profile = name.startsWith("players/profiles/");
  if (kind === "face") {
    const quality = profile ? PROFILE.get(size) : undefined;
    return (
      quality && { quality, options: { width: size, height: size, fit: "cover", gravity: "face" } }
    );
  }
  let widths = name.includes("/banner/") ? WIDE : null;
  if (profile) widths = PROFILE;
  else if (name.startsWith("seasons/squads/")) widths = SQUAD;
  const quality = widths?.get(size);
  return quality && { quality, options: { width: size, fit: "scale-down" } };
}

/** What an address asks for, or null when it is none of ours. */
function asked(url) {
  const { origin, pathname, search } = new URL(url);
  // Anything written otherwise than the URL reads it back (an empty query, say) is another spelling.
  const found =
    url === origin + pathname + search && VERSION.test(search) && ADDRESS.exec(pathname);
  if (!found) return null;
  const [, kind, digits, name] = found;
  const versioned = /^(players\/profiles|seasons\/squads)\//.test(name);
  if (search && !versioned) return null;
  const wanted = { name, versioned, search, path: origin + pathname, size: null };
  if (kind === undefined) return /^(w|face)\d+\//.test(name) ? null : wanted;
  wanted.size = sizeOf(kind, Number(digits), name);
  return wanted.size ? wanted : null;
}

const worker = {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return notFound();
    const wanted = asked(request.url);
    const object = wanted && (await env.BUCKET.get(wanted.name));
    if (!object) return notFound();
    if (wanted.versioned) {
      const sha1 = object.customMetadata?.sha1;
      if (!sha1) return notFound();
      const right = `?v=${sha1.slice(0, 8)}`;
      if (wanted.search !== right) {
        return new Response(null, {
          status: 302,
          headers: { Location: wanted.path + right, "Cache-Control": "no-store" },
        });
      }
    }
    const type = object.httpMetadata?.contentType ?? "application/octet-stream";
    if (wanted.size === null) return picture(object.body, type, KEPT);
    try {
      const output = await env.IMAGES.input(object.body)
        .transform(wanted.size.options)
        .output({ format: "image/webp", quality: wanted.size.quality });
      const resized = output.response();
      if (!resized.ok) throw new Error(`status ${resized.status}`);
      return picture(resized.body, "image/webp", KEPT);
    } catch (error) {
      console.warn(`resize failed: ${error.message}`);
      // The resize has read the first body.
      const stored = await env.BUCKET.get(wanted.name);
      return stored ? picture(stored.body, type, KEPT_BRIEFLY) : notFound();
    }
  },
};

export default worker;
