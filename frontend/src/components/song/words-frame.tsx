"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import styles from "./words.module.css";

const ChordsContext = createContext<{ on: boolean; toggle: () => void } | null>(null);

/** Holds whether the chords and tabs are shown, for the words section of a song that has them. The
 * server sends them hidden (`data-chords="off"`); without scripts a CSS rule shows them and hides
 * the switch, so nobody loses them. */
export function WordsFrame({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <ChordsContext.Provider value={{ on, toggle: () => setOn((value) => !value) }}>
      <div className={styles.frame} data-chords={on ? "on" : "off"}>
        {children}
      </div>
    </ChordsContext.Provider>
  );
}

/** The switch "אקורדים וטאבים" on the words' bar: a real button with `role="switch"`. */
export function ChordsSwitch() {
  const state = useContext(ChordsContext);
  if (state === null) return null;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={state.on}
      className={styles.switch}
      onClick={state.toggle}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14.5 9.5L20 4" />
        <path d="M18.5 2.5l3 3" />
        <path d="M13.8 8.2c-1.6-1.3-3.6-1-4.5.4-.5.8-1.2 1.2-2.3 1.4-2.8.5-4.5 3-3.9 5.8.6 2.7 2.8 4.5 5.3 4.9 2.7.4 5-1.3 5.5-4 .2-1.1.6-1.8 1.4-2.3 1.4-.9 1.7-2.9.4-4.5z" />
        <circle cx="9.5" cy="14.5" r="1.8" />
      </svg>
      <span>אקורדים וטאבים</span>
      <i className={styles.knob} aria-hidden="true" />
    </button>
  );
}
