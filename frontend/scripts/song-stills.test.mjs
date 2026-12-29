import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  HEIGHT,
  isStill,
  jpegSize,
  MIN_BYTES,
  notInFolder,
  picturesOf,
  stillIds,
  WIDTH,
} from "./song-stills.mjs";

/** The bytes of a JPEG that is only a header: start, one comment, the frame (size), then filler. */
function jpeg(width, height, filler = 0) {
  const comment = [0xff, 0xfe, 0x00, 0x05, 0x61, 0x62, 0x63];
  const frame = [
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    0x03,
    0x01,
    0x22,
    0x00,
    0x02,
    0x11,
    0x01,
    0x03,
    0x11,
    0x01,
  ];
  return Uint8Array.from([0xff, 0xd8, ...comment, ...frame, ...new Array(filler).fill(0)]);
}

describe("jpegSize", () => {
  it("reads the size from the frame header, past other segments", () => {
    expect(jpegSize(jpeg(320, 180))).toEqual({ width: 320, height: 180 });
    expect(jpegSize(jpeg(1280, 720))).toEqual({ width: 1280, height: 720 });
  });

  it("gives null for bytes that are no JPEG or have no frame", () => {
    expect(jpegSize(Uint8Array.from([1, 2, 3, 4, 5]))).toBeNull();
    expect(jpegSize(new TextEncoder().encode("<html>404 not found</html>"))).toBeNull();
    expect(jpegSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xfe, 0x00, 0x05, 1, 2, 3]))).toBeNull();
  });
});

describe("isStill", () => {
  it("accepts only a picture of our size that is not the tiny grey stand-in", () => {
    expect(isStill(jpeg(WIDTH, HEIGHT, MIN_BYTES))).toBe(true);
    expect(isStill(jpeg(WIDTH, HEIGHT, 10))).toBe(false); // a grey stand-in is small
    expect(isStill(jpeg(480, 360, MIN_BYTES))).toBe(false); // another size
    expect(isStill(Uint8Array.from([0, 1]))).toBe(false);
  });
});

describe("picturesOf", () => {
  it("asks for one picture for all the videos that share it, and none for a null", () => {
    expect(picturesOf(["a", "b", "c", "d"], { a: "k", b: "k", d: null })).toEqual(["k", "c"]);
  });
});

describe("stillIds", () => {
  const video = (site, id) => ({ site, youtube_id: id, url: "https://example.org" });

  it("takes the first video of each song when it is on YouTube, once each", () => {
    const rows = [
      { videos: [video("youtube", "aaaaaaaaaaa"), video("youtube", "bbbbbbbbbbb")] },
      { videos: [video("facebook", null), video("youtube", "ccccccccccc")] },
      { videos: [] },
      { videos: [video("soundcloud", null)] },
      { videos: [video("youtube", "aaaaaaaaaaa")] },
      { videos: [video("youtube", "ddddddddddd")] },
    ];
    expect(stillIds(rows)).toEqual(["aaaaaaaaaaa", "ddddddddddd"]);
  });
});

describe("notInFolder", () => {
  it("names the listed stills the folder lacks, so the script stops before it compares", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "mp-stills-"));
    writeFileSync(path.join(dir, "a.jpg"), "");
    expect(notInFolder(["a", "b"], dir)).toEqual(["b"]);
    expect(notInFolder(["a"], path.join(dir, "none"))).toEqual(["a"]);
    rmSync(dir, { recursive: true, force: true });
  });
});
