"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { isPress, rise } from "@/components/ui/motion";
import { cx } from "@/lib/cx";
import { hashId } from "@/lib/hash";
import { tabStrip } from "./tab-strip";
import styles from "./tabs.module.css";

export type Tab = {
  /** Stable key, also the suffix of the DOM ids. */
  key: string;
  /** A stable id for the panel, also its `#` address: loading the page with `#<id>` opens the tab.
   * Give it to every tab or to none (the game pages give none). */
  id?: string;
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
  /** The tab that is open on a first visit (default the first); an address or a tab kept from this
   * visit wins over it. The server renders it open, so nothing jumps. */
  first?: number;
  /** What stands at the end of the tab list's row, under it on a phone. */
  aside?: ReactNode;
};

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

/** The key under which a tab list keeps its selected tab for the visit; null when a tab has no
 * `id` (the game pages), so nothing is kept. */
export function tabsVisitKey(tabs: readonly Tab[]): string | null {
  return tabs.every((tab) => tab.id !== undefined)
    ? `tabs|${tabs.map((tab) => tab.id).join(",")}`
    : null;
}

/** The index of the tab whose `id` the address (`#games-cup`) names, or null. */
export function tabForHash(tabs: readonly { id?: string }[], hash: string): number | null {
  const id = hashId(hash);
  if (id === null) return null;
  const index = tabs.findIndex((tab) => tab.id === id);
  return index === -1 ? null : index;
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
 * The server renders that state already (the `first` tab selected, the first by default, the other panels `hidden`), so
 * nothing jumps at hydration. When scripting is off (`@media (scripting: none)`), and from 48rem
 * unless `wide` is "tabs", CSS hides the tab list and shows every panel. */
export function Tabs({ label, tabs, wide = "tabs", first = 0, aside }: Props) {
  const base = useId();
  const isWide = useWide();
  // Tabs with ids keep the open one on Back and forward; the games tab of a season stays as left.
  const [kept, setSelected] = useVisitState<number | null>(tabsVisitKey(tabs), null);
  const selected = kept ?? first;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panels = useRef<HTMLDivElement>(null);
  const moves = useRef(false);

  useLayoutEffect(() => {
    if (moves.current) rise((panels.current?.children[selected] as HTMLElement) ?? null);
    moves.current = false;
  }, [selected]);
  const idOf = (kind: string, tab: Tab) =>
    kind === "panel" && tab.id !== undefined ? tab.id : `${base}-${kind}-${tab.key}`;
  // With every panel showing there are no tabs to belong to: plain groups.
  const role = isWide && wide !== "tabs" ? "group" : "tabpanel";

  // The address names a tab: open it when the page loads (a link, a reload), unless a tab kept
  // from this visit (Back) says otherwise.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on mount only; `tabs` is read once
  useEffect(() => {
    if (kept !== null) return;
    const index = tabForHash(tabs, window.location.hash);
    if (index !== null) setSelected(index);
  }, []);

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

  const list = (
    <div className={cx(styles.list, tabStrip.list)} role="tablist" aria-label={label}>
      {tabs.map((tab, i) => (
        <button
          key={tab.key}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          type="button"
          role="tab"
          id={idOf("tab", tab)}
          aria-selected={i === selected}
          aria-controls={idOf("panel", tab)}
          tabIndex={i === selected ? 0 : -1}
          className={cx(styles.tab, tabStrip.tab)}
          onClick={(event) => {
            moves.current = i !== selected && isPress(event);
            setSelected(i);
          }}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className={cx(styles.tabs, WIDE_LAYOUT[wide])}>
      {aside === undefined ? (
        list
      ) : (
        <div className={styles.head}>
          {list}
          {aside}
        </div>
      )}
      <div ref={panels} className={styles.panels}>
        {tabs.map((tab, i) => (
          <div
            key={tab.key}
            className={styles.panel}
            id={idOf("panel", tab)}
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
