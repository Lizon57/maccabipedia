"use client";

import { type Ref, useEffect, useRef } from "react";
import { SHOW_ALL, SHOW_LESS } from "@/lib/labels";
import styles from "./show-all.module.css";

/** "הצג הכל" / "הצג פחות": one button under a table or a list, in both states the same element, so
 * the focus stays on it. After closing it is scrolled back into view, as what stood above it got
 * shorter. Hidden without scripts. `name`: what it opens, for a screen reader. */
export function ShowAll({
  open,
  onToggle,
  name,
  ref,
}: {
  open: boolean;
  onToggle: () => void;
  name: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  const closing = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) closing.current?.scrollIntoView({ block: "nearest" });
    closing.current = null;
  }, [open]);
  const words = open ? SHOW_LESS : SHOW_ALL;
  return (
    <button
      ref={ref}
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
