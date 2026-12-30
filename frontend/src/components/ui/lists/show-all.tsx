"use client";

import { useEffect, useRef } from "react";
import { SHOW_ALL, SHOW_LESS } from "@/lib/labels";
import styles from "./show-all.module.css";

/** "הצג הכל" / "הצג פחות": one button under a table or a list. A table that grows (the season's)
 * closes again: the same element in both states, so the focus stays on it, scrolled back into view
 * after closing, as what stood above it got shorter. A list that scrolls inside shows it closed
 * only (`useShowAll`). Hidden without scripts. `name`: what it opens, for a screen reader. */
export function ShowAll({
  open,
  onToggle,
  name,
}: {
  open: boolean;
  onToggle: () => void;
  name: string;
}) {
  const closing = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) closing.current?.scrollIntoView({ block: "nearest" });
    closing.current = null;
  }, [open]);
  const words = open ? SHOW_LESS : SHOW_ALL;
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={`${words}, ${name}`}
      onClick={(event) => {
        closing.current = open ? event.currentTarget : null;
        onToggle();
      }}
    >
      {words}
    </button>
  );
}
