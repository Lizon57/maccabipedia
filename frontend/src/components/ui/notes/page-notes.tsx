"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isModifiedClick } from "@/components/ui/links/jump";
import { Toast } from "@/components/ui/toast/toast";
import { NOTES_ON_SCREEN, notesButtonLabel } from "@/lib/labels";
import { marginNumbers, type Note, type NoteView, noteRefId, noteView } from "@/lib/notes/notes";
import { blinkNote } from "./blink";
import { NotesProvider, type NotesState, useNotes } from "./notes-context";
import styles from "./page-notes.module.css";

/** The notes are told once the numbers have stood still this long: a fast scroll past ten of them
 * shows nothing. */
const SETTLE_MS = 150;

/** The room an open note of the margin leaves above the window's end (px). */
const WINDOW_GAP = 8;

/** The most lines a note is cut to when the whole notes do not fit, and the least: one line only in a
 * window with no room for two. */
const LINES_MOST = 8;
const LINES_LEAST = 1;

/** Gives the notes of the margin all the lines they need, or as many as the window has room for. */
function fitLines(list: HTMLElement) {
  const fits = () => list.getBoundingClientRect().bottom + WINDOW_GAP <= window.innerHeight;
  list.style.removeProperty("--note-lines");
  for (let lines = LINES_MOST; lines >= LINES_LEAST && !fits(); lines--) {
    list.style.setProperty("--note-lines", String(lines));
  }
}

/** The strip at the window's top the header and the contents bar cover: the root's scroll padding,
 * which every page keeps for its jumps. */
function coveredTop(): number {
  return Math.round(
    Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) || 0,
  );
}

/** Round a page that has footnotes (T103): watches their numbers and tells the ones on the screen,
 * in the free margin of a wide window (`NotesMargin`) and in a toast everywhere else. CSS picks
 * one. With no notes it is only its children. */
export function PageNotes({ notes, children }: { notes: Note[]; children: ReactNode }) {
  const [shown, setShown] = useState<NoteView>({ view: [], fresh: [] });
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const toast = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<Element, number>());
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const watched = new Map<number, boolean>();
    let timer = 0;
    let top = -1;

    function tell() {
      setShown((previous) => {
        const next = noteView(previous, watched);
        return next.view.join() === previous.view.join() ? previous : next;
      });
      if (![...watched.values()].includes(true)) setOpen(false);
    }

    function start() {
      const covered = coveredTop();
      if (covered === top) return;
      top = covered;
      observer.current?.disconnect();
      observer.current = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const number = elements.current.get(entry.target);
            if (number !== undefined) watched.set(number, entry.isIntersecting);
          }
          window.clearTimeout(timer);
          timer = window.setTimeout(tell, SETTLE_MS);
        },
        { rootMargin: `-${covered}px 0px 0px 0px` },
      );
      for (const element of elements.current.keys()) observer.current.observe(element);
    }

    start();
    window.addEventListener("resize", start, { passive: true });
    return () => {
      window.removeEventListener("resize", start);
      window.clearTimeout(timer);
      observer.current?.disconnect();
      observer.current = null;
    };
  }, []);

  const watch = useCallback((number: number, element: Element) => {
    elements.current.set(element, number);
    observer.current?.observe(element);
    return () => {
      elements.current.delete(element);
      observer.current?.unobserve(element);
    };
  }, []);

  const pick = useCallback((number: number) => {
    setPicked(number);
    // The toast is there only where the margin is not.
    if ((toast.current?.getClientRects().length ?? 0) > 0) setOpen(true);
  }, []);

  // A press on a number, wherever it stands, blinks it everywhere (T115). A draw may bring one more of
  // it: the toast's panel, or the margin once a scroll has settled.
  const blink = useRef<(() => void) | null>(null);
  useEffect(() => blink.current?.());
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (isModifiedClick(event) || !(event.target instanceof Element)) return;
      const number = event.target.closest<HTMLElement>("[data-note]")?.dataset.note;
      if (number !== undefined) blink.current = blinkNote(number);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // The next press anywhere lets the pressed number go.
  useEffect(() => {
    if (picked === null) return;
    const clear = () => setPicked(null);
    document.addEventListener("pointerdown", clear);
    return () => document.removeEventListener("pointerdown", clear);
  }, [picked]);

  const state = useMemo<NotesState>(
    () => ({ ...shown, picked, pick, watch }),
    [shown, picked, pick, watch],
  );

  // The note the toast tells: the newest, else the last one still on the screen.
  const leadNumber = shown.fresh.at(-1) ?? shown.view.at(-1);
  // Its number in the page, the element and not its id: another page has the same ids.
  const lastMark = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (leadNumber !== undefined) lastMark.current = document.getElementById(noteRefId(leadNumber));
  }, [leadNumber]);

  if (notes.length === 0) return children;
  const told = notes.filter((note) => shown.view.includes(note.number));
  const lead = notes.find((note) => note.number === leadNumber);
  return (
    <NotesProvider value={state}>
      {children}
      {/* Always there, so a press can ask whether it shows. */}
      <div ref={toast} className={styles.toast}>
        {lead !== undefined && (
          <Toast
            badge={lead.number}
            words={lead.text}
            topic={lead.number}
            fresh={shown.fresh.includes(lead.number)}
            label={notesButtonLabel(told.map((note) => note.number))}
            title={NOTES_ON_SCREEN}
            open={open}
            onOpenChange={setOpen}
            home={() => lastMark.current}
          >
            <ul className={styles.told}>
              {told.map((note) => (
                <li
                  key={note.number}
                  className={styles.line}
                  data-picked={picked === note.number || undefined}
                >
                  <span className={styles.number} data-note={note.number}>
                    <span>{note.number}</span>
                  </span>
                  <span>{note.rich?.page ?? note.text}</span>
                </li>
              ))}
            </ul>
          </Toast>
        )}
      </div>
    </NotesProvider>
  );
}

/** The notes on the screen, in the margin beside the page: from 96rem their text, cut only when the
 * window has no room for all of it; from 80rem only their numbers. Pointing at one, or pressing its number in the page, opens
 * all of it: the same card grows and moves the ones under it down. For the eye and the mouse only: a
 * reader without them has the links and the list. */
export function NotesMargin({ notes }: { notes: Note[] }) {
  const state = useNotes();
  const [pointed, setPointed] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const isOpen = (number: number) => pointed === number || state?.picked === number;

  // Longer, the list may pass the window's end: it goes up by what is missing, never by more than it
  // grew, or the note would leave the mouse and close.
  const restHeight = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: when a note opens, closes, comes or goes
  useLayoutEffect(() => {
    if (list.current === null) return;
    list.current.style.translate = "";
    if (list.current.querySelector("[data-open]") === null) {
      fitLines(list.current);
      restHeight.current = list.current.getBoundingClientRect().height;
      return;
    }
    const { height, bottom } = list.current.getBoundingClientRect();
    const over = bottom + WINDOW_GAP - window.innerHeight;
    const up = Math.min(over, height - restHeight.current);
    if (up > 0) list.current.style.translate = `0 ${-up}px`;
  }, [pointed, state?.picked, state?.view.join()]);

  // The room changes with the window, and with the page's top scrolling away over the list.
  useEffect(() => {
    function refit() {
      if (list.current === null || list.current.querySelector("[data-open]") !== null) return;
      fitLines(list.current);
      restHeight.current = list.current.getBoundingClientRect().height;
    }
    window.addEventListener("resize", refit, { passive: true });
    document.addEventListener("scrollend", refit, { passive: true });
    return () => {
      window.removeEventListener("resize", refit);
      document.removeEventListener("scrollend", refit);
    };
  }, []);

  const numbers = state === null ? [] : marginNumbers(state.view, state.fresh, state.picked);
  // A note that leaves from under the mouse tells no `pointerleave`: it is let go here, or it would
  // come back open.
  if (pointed !== null && !numbers.includes(pointed)) setPointed(null);
  if (state === null || numbers.length === 0) return null;
  const told = notes.filter((note) => numbers.includes(note.number));
  return (
    <ul ref={list} className={styles.margin} aria-hidden="true">
      {told.map((note) => (
        <li
          key={note.number}
          className={styles.item}
          data-fresh={state.fresh.includes(note.number) || undefined}
          data-open={isOpen(note.number) || undefined}
          onPointerEnter={() => setPointed(note.number)}
          onPointerLeave={() => setPointed(null)}
        >
          <span className={styles.number} data-note={note.number}>
            <span>{note.number}</span>
          </span>
          <span className={styles.text}>{note.rich?.margin ?? note.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** The margin of a page with no table of contents: the notes stand alone at its top. With a table of
 * contents they go under its lines (`PageToc`, `below`). */
export function NotesFrame({ notes, children }: { notes: Note[]; children: ReactNode }) {
  if (notes.length === 0) return children;
  return (
    <div className={styles.frame}>
      <div className={styles.side}>
        <div className={styles.stick}>
          <NotesMargin notes={notes} />
        </div>
      </div>
      {children}
    </div>
  );
}
