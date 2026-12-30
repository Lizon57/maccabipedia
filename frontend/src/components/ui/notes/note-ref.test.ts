import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NoteBack } from "./note-back";
import { NoteAgain, NoteRef } from "./note-ref";

// The press that blinks a number (T115, `page-notes.tsx`) finds its places by this mark. No song has a
// source marked twice yet, so `NoteAgain` is in no page a browser test could open.
describe("a note's number", () => {
  it.each([
    ["in the text", NoteRef],
    ["in the text again", NoteAgain],
    ["in the list", NoteBack],
  ])("says which note it is, %s", (_, Block) => {
    expect(renderToStaticMarkup(createElement(Block, { number: 3 }))).toContain('data-note="3"');
  });
});
