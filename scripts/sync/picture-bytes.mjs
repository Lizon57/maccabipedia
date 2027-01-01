// What a picture's bytes say about it: the kind of file, its hashes and its size in pixels.
import { createHash } from "node:crypto";

const TYPES = [
  ["jpg", "image/jpeg", (b) => b.subarray(0, 3).toString("hex") === "ffd8ff"],
  ["png", "image/png", (b) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"],
  ["webp", "image/webp", (b) => `${b.subarray(0, 4)}${b.subarray(8, 12)}` === "RIFFWEBP"],
];

export const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");

/** A picture's file ending and type, by its first bytes; throws for anything else. */
export function typeOf(bytes) {
  const found = TYPES.find(([, , is]) => is(bytes));
  if (!found) throw new Error("the file is not a picture");
  return { ending: found[0], type: found[1] };
}

/** The markers of a jpg that hold its size (start of frame). */
const isFrame = (marker) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** A jpg's or png's width and height as stored, or null when the bytes do not say. */
export function pixelsOf(bytes) {
  if (typeOf(bytes).ending === "png") {
    if (bytes.length < 24) return null;
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  // A jpg is a row of segments, `ff <marker> <length>`; `ff` may also pad before a marker.
  let at = 2;
  while (at + 9 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1;
    else if (isFrame(marker)) {
      return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    } else at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

const PNG_END = "0000000049454e44ae426082";

/** Whether a jpg or png reaches its end marker; zero bytes may pad a jpg after it. */
export function isWhole(bytes) {
  if (typeOf(bytes).ending === "png") return bytes.subarray(-12).toString("hex") === PNG_END;
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end -= 1;
  return bytes[end - 2] === 0xff && bytes[end - 1] === 0xd9;
}
