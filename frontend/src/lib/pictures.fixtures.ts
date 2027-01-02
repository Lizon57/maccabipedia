// For tests: the address `vitest.config.ts` sets, and what an address asks of the storage.
import byHand from "./pictures-by-hand.json";

export const PICTURES = "https://pictures.test";
/** The names uploaded by hand: no sync writes them, so this list is the only proof of the upload. */
export const BY_HAND: readonly string[] = byHand;

/** The name in the bucket that a picture's address asks for, or the whole address when it is none of
 * the storage's. */
export function nameOf(address: string): string {
  return address
    .replace(`${PICTURES}/`, "")
    .replace(/^(w|face)\d+\//, "")
    .replace(/\?v=\w+$/, "");
}

/** The addresses of a photo: its `src` and each of its `srcSet`. */
export function addressesOf(photo: { src: string; srcSet: string }): string[] {
  return [photo.src, ...photo.srcSet.split(", ").map((part) => part.split(" ")[0] ?? "")];
}
