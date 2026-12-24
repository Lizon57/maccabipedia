"use client";

import type { ReactNode } from "react";
import { Th } from "@/components/ui/data-table";
import { useVisitState } from "@/components/ui/use-visit-state";
import styles from "./career-table.module.css";

type Props = {
  /** Unique on the page; the open state is kept under it for the visit. */
  id: string;
  defaultOpen: boolean;
  /** The button's accessible name, with its season. */
  openerName: string;
  /** The season, its icons: next to the button, in the first cell. */
  head: ReactNode;
  /** The season's number cells. */
  cells: ReactNode;
  /** The tinted rows of its competitions. */
  children: ReactNode;
};

/** One season of the career table: a `<tbody>` with the season's row and its competitions' rows.
 * Only the button is a client part; the rows are in the HTML either way (CSS hides them while the
 * season is closed, and `scripting: none` shows them all). Several seasons can be open. */
export function SeasonGroup({ id, defaultOpen, openerName, head, cells, children }: Props) {
  const [open, setOpen] = useVisitState<boolean>(`player-season|${id}`, defaultOpen);
  return (
    <tbody className={styles.group} data-open={open}>
      <tr>
        <Th scope="row" sticky>
          <span className={styles.season}>
            <button
              type="button"
              className={styles.opener}
              aria-expanded={open}
              aria-label={openerName}
              onClick={() => setOpen(!open)}
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M5 12h14" />
                {open ? null : <path d="M12 5v14" />}
              </svg>
            </button>
            {head}
          </span>
        </Th>
        {cells}
      </tr>
      {children}
    </tbody>
  );
}
