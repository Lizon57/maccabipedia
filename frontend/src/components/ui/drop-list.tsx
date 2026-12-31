"use client";

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type ToggleEvent,
  useEffect,
  useRef,
} from "react";
import { ChevronIcon, CloseIcon } from "@/components/shell/icons";
import { Icon } from "@/components/ui/branch-icons";
import { type Choice, ChoiceList, ChoiceRows } from "@/components/ui/choice-rows";
import { useCloseOnFocusOut } from "@/components/ui/hooks/use-close-on-focus-out";
import { isModified } from "@/components/ui/links/jump";
import { pill } from "@/components/ui/pill";
import { cx } from "@/lib/cx";
import { LIST_CLOSE } from "@/lib/labels";
import styles from "./drop-list.module.css";

/** Up to this many are rows in full view; more scroll in a frame, with a search. */
const SHORT = 5;
/** A second click this soon and near (ms, px) is the end of a double click. */
const AGAIN_MS = 500;
const AGAIN_PX = 30;
/** More than this in one scroll event is the page jumping, not a reader's wheel (px). */
const JUMP = 200;
/** Where the list is a window under its button, no longer a sheet (the CSS has the same width). */
const WINDOW = "(min-width: 48rem)";

/** The list is gone at the first click: a double click's second one would press what it covered. */
function swallowSecond(first: MouseEvent) {
  // the keyboard has no second click
  if (first.detail === 0) return;
  const { clientX, clientY } = first;
  const stop = (next: globalThis.MouseEvent) => {
    if (Math.hypot(next.clientX - clientX, next.clientY - clientY) > AGAIN_PX) return;
    next.preventDefault();
    next.stopPropagation();
  };
  window.addEventListener("click", stop, true);
  setTimeout(() => window.removeEventListener("click", stop, true), AGAIN_MS);
}

/** The order's sign: an arrow down beside an arrow up. */
export function SortIcon() {
  return (
    <Icon size={18} strokeWidth={2.2}>
      <path d="M7 5v14M3.5 15.5L7 19l3.5-3.5M17 19V5M13.5 8.5L17 5l3.5 3.5" />
    </Icon>
  );
}

type Props = {
  /** The popover's id, and the name the window finds its button by. */
  id: string;
  /** "סדר": the sheet's title, said before the value on the button. */
  label: string;
  /** What the button shows. */
  value: string;
  choices: readonly Choice[];
  /** A press on a row; the list closes by itself. Without it the link is simply followed. */
  onPress?: (choice: Choice, event: MouseEvent<HTMLAnchorElement>) => void;
  icon?: ReactNode;
  /** A filter is chosen here: the button is blue. */
  on?: boolean;
  /** The button's place in its page. */
  className?: string;
};

/** A button and its list in the browser's popover (T145): a sheet at the foot of a phone, a window
 * under the button from 48rem. It opens without scripts, and Escape, a press outside and the focus
 * going back to the button are the browser's. */
export function DropList({ id, label, value, choices, onPress, icon, on, className }: Props) {
  const pane = useRef<HTMLDivElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const anchor = `--${id}`;
  useCloseOnFocusOut(popover, button);
  const unwatch = useRef<() => void>(undefined);
  useEffect(() => () => unwatch.current?.(), []);

  function press(choice: Choice, event: MouseEvent<HTMLAnchorElement>) {
    if (isModified(event)) return;
    swallowSecond(event);
    popover.current?.hidePopover();
    onPress?.(choice, event);
  }

  // An open window closes when the page jumps under it (a filtered list that just arrived) or its
  // button is scrolled away. A sheet stays: it does not move, and a phone's keyboard shifts the page.
  function watch() {
    let last = window.scrollY;
    const onScroll = () => {
      const jumped = Math.abs(window.scrollY - last) > JUMP;
      last = window.scrollY;
      const box = button.current?.getBoundingClientRect();
      const left = box !== undefined && (box.bottom <= 0 || box.top >= window.innerHeight);
      if (jumped || left) popover.current?.hidePopover();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }

  function toggled(event: ToggleEvent<HTMLDivElement>) {
    unwatch.current?.();
    if (event.newState !== "open") return;
    if (window.matchMedia(WINDOW).matches) unwatch.current = watch();
    // The keyboard starts on the chosen row.
    pane.current?.querySelector<HTMLElement>("a[aria-current]")?.focus({ preventScroll: true });
  }

  const List = choices.length > SHORT ? ChoiceList : ChoiceRows;

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        style={{ anchorName: anchor } as CSSProperties}
        className={cx(pill("white"), styles.button, on && styles.on, className)}
      >
        {icon}
        <span className="sr-only">{label}: </span>
        <span className={styles.value}>{value}</span>
        <ChevronIcon size={16} />
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        onToggle={toggled}
        className={styles.drop}
        style={{ positionAnchor: anchor } as CSSProperties}
      >
        <button
          type="button"
          className={styles.scrim}
          popoverTarget={id}
          popoverTargetAction="hide"
          tabIndex={-1}
          aria-hidden="true"
        />
        <div ref={pane} className={styles.window}>
          <div className={styles.head}>
            <p className={styles.title}>{label}</p>
            <button
              type="button"
              className={styles.close}
              popoverTarget={id}
              popoverTargetAction="hide"
              aria-label={LIST_CLOSE}
            >
              <CloseIcon size={22} />
            </button>
          </div>
          <div className={styles.body}>
            <List choices={choices} onPress={press} />
          </div>
        </div>
      </div>
    </>
  );
}
