import type { Words } from "@/lib/tile";

/** A tile's line, its scores and years isolated. */
export function TileWords({ words }: { words: Words }) {
  return words.map((part, at) =>
    typeof part === "string" ? (
      part
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: a line's pieces never move
      <bdi key={at} dir="ltr">
        {part.ltr}
      </bdi>
    ),
  );
}
