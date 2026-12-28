"use client";

import { createContext, useContext } from "react";

export type NotesState = {
  /** The numbers on the screen now, in order. */
  view: readonly number[];
  /** Those of them that have just come: they pop. */
  fresh: readonly number[];
  /** The number the reader pressed, until the next press anywhere. */
  picked: number | null;
  pick: (number: number) => void;
  /** Watches a number in the page; returns how to stop. */
  watch: (number: number, element: Element) => () => void;
};

const NotesContext = createContext<NotesState | null>(null);

export const NotesProvider = NotesContext.Provider;
/** The page's notes, or null on a page that has none. */
export const useNotes = (): NotesState | null => useContext(NotesContext);
