// The Worker that serves our pictures from their private bucket (T53). `pictures.mjs deploy` sends
// this file as it is, so it imports nothing.
//
//   /<name>                     the picture as stored
//   /w800|w1080|w1280/<name>    a banner photo at that width, made by Cloudflare Images
//
// Only our widths, and only a picture that is in the bucket, reach a resize: each new pair of the two
// counts against the 5,000 free ones of a month. And each has one address, written exactly so: any
// other spelling of it, or a query, is a 404, so nobody runs the resizer again by asking differently.

/** Our widths, each with the WebP quality that keeps a banner photo no heavier than the file we had of
 * it in `public/` (measured 2026-12-29: at 75 Cloudflare's 1080 was up to a quarter heavier). */
const QUALITY = new Map([
  [800, 75],
  [1080, 55],
  [1280, 75],
]);
/** D158: a changed picture gets a new name. */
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

/** `/<name>` or `/w<width>/<name>`, nothing encoded: our names need no encoding. */
const ADDRESS = /^\/(?:w([1-9]\d*)\/)?((?:[\w-]+\/)*[\w-]+\.\w+)$/;

/** The name and width an address asks for, or null when it is none of ours. */
function asked(url) {
  const { origin, pathname } = new URL(url);
  // Anything the address holds beyond its path (a query, even an empty one) is another spelling.
  const found = url === origin + pathname && ADDRESS.exec(pathname);
  if (!found) return null;
  const [, sized, name] = found;
  if (sized === undefined) return /^w\d+\//.test(name) ? null : { name, width: null };
  const width = Number(sized);
  return QUALITY.has(width) && name.includes("/banner/") ? { name, width } : null;
}

const worker = {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return notFound();
    const wanted = asked(request.url);
    const object = wanted && (await env.BUCKET.get(wanted.name));
    if (!object) return notFound();
    const type = object.httpMetadata?.contentType ?? "application/octet-stream";
    if (wanted.width === null) return picture(object.body, type, KEPT);
    try {
      const output = await env.IMAGES.input(object.body)
        .transform({ width: wanted.width, fit: "scale-down" })
        .output({ format: "image/webp", quality: QUALITY.get(wanted.width) });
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
