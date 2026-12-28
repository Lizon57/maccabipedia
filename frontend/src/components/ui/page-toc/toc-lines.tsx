"use client";

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cx } from "@/lib/cx";
import type { TocCurrent, TocEntry, TocPart } from "@/lib/page-toc";
import styles from "./toc-lines.module.css";

type Props = {
  parts: TocPart[];
  current: TocCurrent;
  onJump: (entry: TocEntry, event: MouseEvent<HTMLAnchorElement>) => void;
  below?: ReactNode;
};

/** The wide-screen design (D107): a short line per place in the page's empty margin; the
 * names show on hover or focus, the one in view always from 96rem. CSS shows this list only where
 * there is a mouse and room, so a screen reader meets one list. */
export function TocLines({ parts, current, onJump, below }: Props) {
  // Escape closes what hover or focus opened, until the pointer or focus leaves.
  const [dismissed, setDismissed] = useState(false);
  // Escape elsewhere (a header menu) must not touch the lines: only while they are open.
  const engaged = useRef({ hovered: false, focused: false });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const { hovered, focused } = engaged.current;
      if (event.key === "Escape" && (hovered || focused)) setDismissed(true);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only resets the Escape state, nothing to operate
    <div
      className={styles.lines}
      data-dismissed={dismissed ? "true" : undefined}
      onPointerEnter={() => {
        engaged.current.hovered = true;
      }}
      onPointerLeave={() => {
        engaged.current.hovered = false;
        setDismissed(false);
      }}
      onFocus={() => {
        engaged.current.focused = true;
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        engaged.current.focused = false;
        setDismissed(false);
      }}
    >
      <div
        className={styles.stick}
        // How many lines and gaps there are: what stands below gets its room from them.
        style={
          below === undefined
            ? undefined
            : ({
                "--toc-lines": parts.reduce((sum, part) => sum + 1 + part.entries.length, 0),
                "--toc-gaps": parts.length - 1,
              } as CSSProperties)
        }
        data-below={below === undefined ? undefined : ""}
      >
        <ol className={styles.list}>
          {parts.map((part) => (
            <li key={part.id}>
              <a
                href={`#${part.id}`}
                className={cx(styles.line, styles["line-part"])}
                // The part is the marked place when it stands alone or is closed (T39: its bar is
                // then the one place); blue only when the marked place is an entry inside it.
                data-reading={
                  part.entries.length > 0 && current.part === part.id && current.entry !== part.id
                    ? "true"
                    : undefined
                }
                aria-current={current.entry === part.id ? "location" : undefined}
                onClick={(event) => {
                  // The part is a place of its own: its heading, no entry of the list.
                  onJump({ id: part.id, label: part.label, count: null }, event);
                }}
              >
                <span className={styles.name}>{part.label}</span>
              </a>
              {part.entries.length > 0 && (
                <ol className={styles.entries}>
                  {part.entries.map((entry) => (
                    <li key={entry.id}>
                      <a
                        href={`#${entry.id}`}
                        className={styles.line}
                        aria-current={current.entry === entry.id ? "location" : undefined}
                        onClick={(event) => onJump(entry, event)}
                      >
                        <span className={styles.name}>{entry.label}</span>
                        {entry.count && <span className="sr-only">{`, ${entry.count.text}`}</span>}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
        {below}
      </div>
    </div>
  );
}
