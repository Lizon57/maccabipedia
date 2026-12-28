"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { CLOSE_LABEL } from "@/lib/labels";
import styles from "./toast.module.css";

/** How long the words stay open beside the badge. */
export const PEEK_MS = 3500;

type Props = {
  /** What stands in the round badge: a number, an icon. */
  badge: ReactNode;
  /** The words that open beside the badge for a moment, cut to one line. */
  words: string;
  /** The thing being told. */
  topic: string | number;
  /** The topic has just come: the badge pops and the words open. False when an older one is all that
   * is left: it was told already. */
  fresh: boolean;
  /** What the badge means, in words: the start of the button's accessible name. */
  label: string;
  /** The panel's title and what it holds, shown on a press. */
  title: string;
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes when the whole toast is taken away while its panel has it. */
  home: () => HTMLElement | null;
};

/** A toast (T103): a small round button over the page's bottom corner that says there is something
 * worth a look, without stopping the reader: nothing is dimmed, the page scrolls on, the focus stays
 * where it was. Its words open for a moment and fold away; a press opens a panel with the rest, and
 * the X or Escape closes it. The first use is a phone's footnotes. For what the reader must answer
 * use something else: a toast can be missed. */
export function Toast({
  badge,
  words,
  topic,
  fresh,
  label,
  title,
  children,
  open,
  onOpenChange,
  home,
}: Props) {
  const titleId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  // Where the focus goes back to when the panel closes.
  const from = useRef<Element | null>(null);
  const homeNow = useRef(home);
  homeNow.current = home;
  const [told, setTold] = useState<string | number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setTold(topic), PEEK_MS);
    return () => window.clearTimeout(timer);
  }, [topic]);

  useEffect(() => {
    if (!open) return;
    from.current = document.activeElement;
    close.current?.focus({ preventScroll: true });
    return () => {
      // The page may have taken the focus meanwhile: then it is the reader's.
      const active = document.activeElement;
      if (active !== null && active !== document.body && active !== close.current) return;
      const back = from.current;
      const target = back instanceof HTMLElement && back !== document.body ? back : button.current;
      // A frame later: the button is hidden until the panel is gone.
      requestAnimationFrame(() =>
        (target?.isConnected ? target : homeNow.current())?.focus({ preventScroll: true }),
      );
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <div className={styles.toast}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-haspopup="dialog"
        aria-expanded={open}
        hidden={open}
        onClick={() => {
          setTold(topic);
          onOpenChange(true);
        }}
      >
        <span className="sr-only">{label}: </span>
        {/* Before the badge: it is drawn over the words' end. */}
        {fresh && told !== topic && (
          <span key={`words-${topic}`} className={styles.words}>
            {words}
          </span>
        )}
        <span
          key={`badge-${topic}`}
          className={styles.badge}
          data-fresh={fresh || undefined}
          aria-hidden="true"
        >
          {badge}
        </span>
      </button>
      {open && (
        <div className={styles.panel} role="dialog" aria-labelledby={titleId}>
          <div className={styles.head}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            <button
              ref={close}
              type="button"
              className={styles.close}
              aria-label={CLOSE_LABEL}
              onClick={() => onOpenChange(false)}
            >
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
                <path d="M4 4L16 16M16 4L4 16" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </div>
  );
}
