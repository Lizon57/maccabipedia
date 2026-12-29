// Where our pictures are (T50, T53). Every picture address is made here and nowhere else: they live in
// outside storage, behind the Worker of `scripts/pictures-worker.mjs`. `PICTURES_URL` is its address,
// read when the server runs (`.env.local`, or the host's environment). With none set there is no
// address, and each caller draws what it draws for a picture we do not hold.
// A name is the picture's name in the bucket (`songs/stills/<id>.jpg`); `pictures-held.json` lists them.
import "server-only";

/** The widths, in px, the Worker makes of a banner photo. */
const BANNER_WIDTHS = [800, 1080, 1280] as const;

const root = () => process.env.PICTURES_URL?.replace(/\/+$/, "") || null;

/** The address of a picture as stored, or null when no address is set. */
export function pictureUrl(name: string): string | null {
  const base = root();
  return base === null ? null : `${base}/${name}`;
}

/** A banner photo in each width, for `<img src srcSet>`; `src` is the widest. A width as wide as
 * the stored picture or wider is the stored picture itself: it is never enlarged, nor compressed
 * again for nothing. `sourceWidth` is given only for a stored picture no wider than our widest. */
export function bannerPicture(
  name: string,
  sourceWidth = Number.POSITIVE_INFINITY,
): { src: string; srcSet: string } | null {
  const base = root();
  if (base === null) return null;
  const files = BANNER_WIDTHS.filter((width) => width < sourceWidth).map((width) => ({
    width: width as number,
    url: `${base}/w${width}/${name}`,
  }));
  if (sourceWidth <= Math.max(...BANNER_WIDTHS)) {
    files.push({ width: sourceWidth, url: `${base}/${name}` });
  }
  return {
    src: files.at(-1)?.url ?? `${base}/${name}`,
    srcSet: files.map(({ width, url }) => `${url} ${width}w`).join(", "),
  };
}
