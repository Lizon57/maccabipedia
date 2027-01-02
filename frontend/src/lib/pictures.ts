// Where our pictures are (T50, T53). Every picture address is made here and nowhere else: they live in
// outside storage, behind the Worker of `scripts/pictures-worker.mjs`. `PICTURES_URL` is its address,
// read when the server runs (`.env.local`, or the host's environment). With none set there is no
// address, and each caller draws what it draws for a picture we do not hold.
// A name is the picture's name in the bucket (`songs/stills/<id>.jpg`); `scripts/pictures.mjs` lists them.
// A synced picture (T141) keeps its name when the wiki's photo changes, so its address carries the
// start of its sha1 as `?v=` (D158): the Worker asks for it.
import "server-only";

/** The widths, in px, the Worker makes of a banner photo. */
const BANNER_WIDTHS = [800, 1080, 1280] as const;

const root = () => process.env.PICTURES_URL?.replace(/\/+$/, "") || null;

/** The address of a picture as stored, or null when no address is set. */
export function pictureUrl(name: string): string | null {
  const base = root();
  return base === null ? null : `${base}/${name}`;
}

const version = (sha1: string) => `?v=${sha1.slice(0, 8)}`;

/** A synced player photo at its one size: a wide one is cut square round the face. */
export function profilePicture(file: string, sha1: string, wide: boolean): string | null {
  const size = wide ? "face320" : "w320";
  return pictureUrl(`${size}/players/profiles/${file}${version(sha1)}`);
}

/** A season's squad photo on a card, for `<img src srcSet>`: a phone takes the small one (T143). */
export function squadPicture(file: string, sha1: string): { src: string; srcSet: string } | null {
  const at = (width: number) => pictureUrl(`w${width}/seasons/squads/${file}${version(sha1)}`);
  const src = at(800);
  return src === null ? null : { src, srcSet: `${at(480)} 480w, ${src} 800w` };
}

/** A banner photo in each width, for `<img src srcSet>`; `src` is the widest. A width as wide as
 * the stored picture or wider is the stored picture itself: it is never enlarged, nor compressed
 * again for nothing. `sourceWidth` is given only for a stored picture no wider than our widest, and
 * `sha1` only for a synced one. */
export function bannerPicture(
  name: string,
  sourceWidth = Number.POSITIVE_INFINITY,
  sha1?: string,
): { src: string; srcSet: string } | null {
  const base = root();
  if (base === null) return null;
  const query = sha1 === undefined ? "" : version(sha1);
  const files = BANNER_WIDTHS.filter((width) => width < sourceWidth).map((width) => ({
    width: width as number,
    url: `${base}/w${width}/${name}${query}`,
  }));
  if (sourceWidth <= Math.max(...BANNER_WIDTHS)) {
    files.push({ width: sourceWidth, url: `${base}/${name}${query}` });
  }
  return {
    src: files.at(-1)?.url ?? `${base}/${name}${query}`,
    srcSet: files.map(({ width, url }) => `${url} ${width}w`).join(", "),
  };
}

/** A ticket's or season card's stored picture (T181), the large one or the small copy: its name holds
 * the wiki file's sha1, so it carries no `?v=`. */
export function collectibleUrl(file: string, small = false): string | null {
  return pictureUrl(`collectibles/${small ? "small/" : ""}${file}`);
}

/** A library cover's stored picture (T194), the large one or the small copy. */
export function libraryCoverUrl(file: string, small = false): string | null {
  return pictureUrl(`library/covers/${small ? "small/" : ""}${file}`);
}
