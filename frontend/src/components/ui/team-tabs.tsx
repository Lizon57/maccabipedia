"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import styles from "./team-tabs.module.css";

export type TeamTab = {
  /** Stable key, also the suffix of the DOM ids. */
  key: string;
  /** The team's name: the tab label and the panel's accessible name. */
  name: string;
  content: ReactNode;
};

type Props = {
  /** The accessible name of the tab list ("בחירת קבוצה"). */
  label: string;
  /** From 48rem the panels stack, one under the other, instead of sitting side by side. */
  stacked?: boolean;
  tabs: TeamTab[];
};

// 48rem is the content breakpoint (D80); JS needs it only to give the panels their ARIA role.
const WIDE = "(min-width: 48rem)";

function subscribeWide(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True from 48rem (both panels show: plain groups); false on phones and on the server. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** The tab a key moves to, or null for a key that does nothing. The next tab is on the left in an RTL
 * page, so there ArrowLeft goes forward and ArrowRight back. */
export function nextTab(key: string, index: number, count: number, rtl: boolean): number | null {
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  if (key === forward) return (index + 1) % count;
  if (key === back) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** The team pills (T15): below 48rem an ARIA tab list shows one team at a time (arrow keys, Home
 * and End move and select). The server renders that state already (Maccabi selected, the other
 * panel `hidden`), so nothing jumps at hydration. From 48rem, and when scripting is off
 * (`@media (scripting: none)`), CSS hides the tab list and shows every panel. */
export function TeamTabs({ label, tabs, stacked = false }: Props) {
  const base = useId();
  const wide = useWide();
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const idOf = (kind: string, key: string) => `${base}-${kind}-${key}`;

  function move(to: number) {
    const next = (to + tabs.length) % tabs.length;
    setSelected(next);
    buttons.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const to = nextTab(event.key, index, tabs.length, rtl);
    if (to === null) return;
    move(to);
    event.preventDefault();
  }

  return (
    <div className={styles.tabs}>
      {
        <div className={styles.list} role="tablist" aria-label={label}>
          {tabs.map((tab, i) => (
            <button
              key={tab.key}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={idOf("tab", tab.key)}
              aria-selected={i === selected}
              aria-controls={idOf("panel", tab.key)}
              tabIndex={i === selected ? 0 : -1}
              className={styles.tab}
              onClick={() => setSelected(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {tab.name}
            </button>
          ))}
        </div>
      }
      <div className={stacked ? `${styles.panels} ${styles.stacked}` : styles.panels}>
        {tabs.map((tab, i) => (
          <div
            key={tab.key}
            className={styles.panel}
            id={idOf("panel", tab.key)}
            {...{ role: wide ? "group" : "tabpanel", "aria-label": tab.name }}
            hidden={i !== selected}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </div>
  );
}
