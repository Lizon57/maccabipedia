"use client";

import { type MouseEvent, useEffect, useRef } from "react";
import { goInto, isModified, jumpTo } from "@/components/ui/links/jump";
import { noteRefLabel } from "@/lib/labels";
import { noteId, noteRefId } from "@/lib/notes/notes";
import styles from "./note-ref.module.css";
import { useNotes } from "./notes-context";

/** A note's number after the word it is about; nothing where there is no note (`number` is what the
 * page's `NoteNumbers` holds for the place). A link to the note in the list at the page's end, so it
 * works without scripts. With them a press shows the note where the reader is, in the margin or in
 * the toast, and Enter goes to the list, where a keyboard or a screen reader can read on. */
export function NoteRef({ number }: { number: number | undefined }) {
  if (number === undefined) return null;
  return <Mark number={number} />;
}

/** One more number of a note that already has its place: a plain link to the note in the list, with
 * no id and nothing told when it comes on the screen. */
export function NoteAgain({ number, tabIndex }: { number: number; tabIndex?: number }) {
  return (
    <sup className={styles.ref}>
      <a
        href={`#${noteId(number)}`}
        className={styles.mark}
        aria-label={noteRefLabel(number)}
        data-note={number}
        tabIndex={tabIndex}
        onClick={jumpTo(noteId(number))}
      >
        {number}
      </a>
    </sup>
  );
}

function Mark({ number }: { number: number }) {
  const element = useRef<HTMLAnchorElement>(null);
  const notes = useNotes();
  const watch = notes?.watch;

  useEffect(() => {
    if (watch === undefined || element.current === null) return;
    return watch(number, element.current);
  }, [watch, number]);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (notes === null || event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    // A press from the keyboard has no click count.
    if (event.detail === 0) goInto(noteId(number));
    else notes.pick(number);
  }

  return (
    <sup className={styles.ref}>
      <a
        ref={element}
        id={noteRefId(number)}
        href={`#${noteId(number)}`}
        className={styles.mark}
        aria-label={noteRefLabel(number)}
        data-note={number}
        data-fresh={notes?.fresh.includes(number) || undefined}
        onClick={onClick}
      >
        {number}
      </a>
    </sup>
  );
}
