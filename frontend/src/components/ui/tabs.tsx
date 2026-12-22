"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import styles from "./tabs.module.css";

export type Tab = {
  /** Stable key, also the suffix of the DOM ids. */
  key: string;
  /** What the tab button shows: a word, or an icon and a word. */
  label: ReactNode;
  /** The panel's accessible name. */
  name: string;
  content: ReactNode;
};

type Props = {
  /** The accessible name of the tab list ("בחירת קבוצה"). */
  label: string;
  tabs: Tab[];
  /** From 48rem: stay tabs (the default), or drop the tab list and show every panel, side by side
   * ("columns") or one under the other ("stacked"). */
  wide?: "tabs" | "columns" | "stacked";
  /** "pills": a rounded track with the selected tab filled. "bar": flat tabs sharing the row. */
  look?: "pills" | "bar";
};

const LOOK = { pills: styles["look-pills"], bar: styles["look-bar"] };
const WIDE_LAYOUT = { tabs: "", columns: styles["wide-columns"], stacked: styles["wide-stacked"] };

// 48rem is the content breakpoint (D80); JS needs it only to give the panels their ARIA role.
const WIDE = "(min-width: 48rem)";

function subscribeWide(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True from 48rem; false on phones and on the server. */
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

/** An ARIA tab list that shows one panel at a time (arrow keys, Home and End move and select).
 * The server renders that state already (the first tab selected, the other panels `hidden`), so
 * nothing jumps at hydration. When scripting is off (`@media (scripting: none)`), and from 48rem
 * unless `wide` is "tabs", CSS hides the tab list and shows every panel. */
export function Tabs({ label, tabs, wide = "tabs", look = "pills" }: Props) {
  const base = useId();
  const isWide = useWide();
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const idOf = (kind: string, key: string) => `${base}-${kind}-${key}`;
  // With every panel showing there are no tabs to belong to: plain groups.
  const role = isWide && wide !== "tabs" ? "group" : "tabpanel";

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
    <div className={[styles.tabs, LOOK[look], WIDE_LAYOUT[wide]].filter(Boolean).join(" ")}>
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
            {tab.label}
          </button>
        ))}
      </div>
      <div className={styles.panels}>
        {tabs.map((tab, i) => (
          <div
            key={tab.key}
            className={styles.panel}
            id={idOf("panel", tab.key)}
            {...{ role, "aria-label": tab.name }}
            hidden={i !== selected}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </div>
  );
}
