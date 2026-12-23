"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import { TOC_LABEL, TOP_LABEL } from "@/lib/labels";
import type { TocCurrent, TocEntry, TocPart } from "@/lib/page-toc";
import { ArrowUpIcon, ChevronIcon, ListIcon } from "./icons";
import styles from "./toc-bar.module.css";

type Props = {
  parts: TocPart[];
  current: TocCurrent;
  onJump: (entry: TocEntry, event: MouseEvent<HTMLAnchorElement>) => void;
  onTop: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/** The phone design: a thin blue bar saying where the reader is, and a list that opens over the
 * page. Native `<details>` all through, so without scripts the bar reads "תוכן עניינים", opens the
 * full list, and every link works. With scripts the open state is held here: the click is taken
 * over, so a choice, a tap outside or Escape can close it. The progress line is a child of the
 * nav's `--toc-progress` (0 to 1), set by the page's hook without a render. */
export function TocBar({ parts, current, onJump, onTop }: Props) {
  const [open, setOpen] = useState(false);
  // Which parts are open: fixed when the list opens (to the current part), then changed only by the
  // reader, so scrolling under a focused link never folds the group it sits in. Before the list
  // has opened, the groups follow the current part.
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      summary.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const part = parts.find((p) => p.id === current.part);
  const entry = part?.entries.find((e) => e.id === current.entry);
  const isOpen = (p: TocPart) => manual[p.id] ?? (current.part === null || current.part === p.id);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only closes the list when focus leaves
    <div
      className={styles.bar}
      onBlur={(event) => {
        // Tab past the last link: the list closes instead of staying over the focused element.
        const to = event.relatedTarget;
        if (open && to instanceof Node && !event.currentTarget.contains(to)) setOpen(false);
      }}
    >
      {open && <div className={styles.scrim} aria-hidden="true" onClick={() => setOpen(false)} />}
      <details className={styles.details} open={open}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a summary is interactive; the click is taken over to hold the open state */}
        <summary
          ref={summary}
          className={styles.now}
          onClick={(event) => {
            event.preventDefault();
            if (!open) {
              setManual(
                Object.fromEntries(
                  parts.map((p) => [p.id, current.part === null || current.part === p.id]),
                ),
              );
            }
            setOpen(!open);
          }}
        >
          <ListIcon />
          <span className={styles["now-text"]}>
            {part ? (
              <>
                {part.short}
                {entry && (
                  <>
                    {" · "}
                    <b className={styles["now-section"]}>{entry.label}</b>
                  </>
                )}
              </>
            ) : (
              TOC_LABEL
            )}
          </span>
          <span className={styles.chevron}>
            <ChevronIcon />
          </span>
        </summary>
        <div className={styles.drop}>
          <ol className={styles.parts}>
            {parts.map((p) => (
              <li key={p.id}>
                {p.entries.length === 0 ? (
                  // A part with nothing inside (one kind of games): its heading is the only place.
                  <a
                    href={`#${p.id}`}
                    className={`${styles["group-summary"]} ${styles["group-link"]}`}
                    aria-current={current.part === p.id ? "location" : undefined}
                    onClick={(event) => {
                      onJump({ id: p.id, label: p.label, count: null }, event);
                      setOpen(false);
                    }}
                  >
                    {p.label}
                  </a>
                ) : (
                  <details className={styles.group} open={isOpen(p)}>
                    {/* biome-ignore lint/a11y/noStaticElementInteractions: as above */}
                    <summary
                      className={styles["group-summary"]}
                      onClick={(event) => {
                        event.preventDefault();
                        setManual({ ...manual, [p.id]: !isOpen(p) });
                      }}
                    >
                      <span>{p.label}</span>
                      <span className={styles.chevron}>
                        <ChevronIcon />
                      </span>
                    </summary>
                    <ol className={styles.entries}>
                      {p.entries.map((e) => (
                        <li key={e.id}>
                          <a
                            href={`#${e.id}`}
                            className={styles.item}
                            aria-current={current.entry === e.id ? "location" : undefined}
                            onClick={(event) => {
                              onJump(e, event);
                              setOpen(false);
                            }}
                          >
                            <span>{e.label}</span>
                            {e.count && (
                              <>
                                <span className={styles.count} aria-hidden="true">
                                  {e.count.value}
                                </span>
                                <span className="sr-only">{`, ${e.count.text}`}</span>
                              </>
                            )}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
            ))}
          </ol>
          {/* biome-ignore lint/a11y/useValidAnchor: a real link (works without scripts); the click only closes the list and scrolls */}
          <a
            href="#top"
            className={styles.top}
            onClick={(event) => {
              onTop(event);
              setOpen(false);
            }}
          >
            <ArrowUpIcon />
            {TOP_LABEL}
          </a>
        </div>
      </details>
      <div className={styles.progress} aria-hidden="true">
        <div className={styles["progress-fill"]} />
      </div>
    </div>
  );
}
