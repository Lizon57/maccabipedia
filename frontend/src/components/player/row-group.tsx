"use client";

import { createContext, type ReactNode, useContext } from "react";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { Th } from "@/components/ui/table/data-table";
import styles from "./career-table.module.css";

type Props = {
  /** Unique on the page; the open state is kept under it for the visit. */
  id: string;
  defaultOpen: boolean;
  /** The button's accessible name, with its season, competition or period. */
  openerName: string;
  /** What the row is of (a season and its icons): next to the button, in the first cell. */
  head: ReactNode;
  /** The row's number cells. */
  cells: ReactNode;
  children: ReactNode;
};

/** The period a group is in: its id, and whether it is open. Null: no periods (one spell, or the
 * by-competition table). */
const Period = createContext<{ id: string; open: boolean } | null>(null);

function Opener({
  id,
  open,
  name,
  toggle,
}: {
  id: string;
  open: boolean;
  name: string;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.opener}
      aria-expanded={open}
      aria-label={name}
      data-opens={id}
      onClick={toggle}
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
  );
}

/** One season or kind of competition of the career table: a `<tbody>` with its row and its
 * competitions' rows. Only the button is a client part; the rows are in the HTML either way (CSS
 * hides them while it is closed, and `scripting: none` shows them all). Several can be open. */
export function RowGroup({ id, defaultOpen, openerName, head, cells, children }: Props) {
  const [open, setOpen] = useVisitState<boolean>(`player-row|${id}`, defaultOpen);
  const period = useContext(Period);
  return (
    <tbody
      className={styles.group}
      data-open={open}
      data-in={period?.id}
      data-away={period?.open === false ? "" : undefined}
    >
      <tr>
        <Th scope="row" sticky>
          <span className={styles.opening}>
            <Opener id={id} open={open} name={openerName} toggle={() => setOpen(!open)} />
            {head}
          </span>
        </Th>
        {cells}
      </tr>
      {children}
    </tbody>
  );
}

/** A period of several: its grey row, and its seasons (`children`, `RowGroup`s), which it hides
 * while it is closed, so the periods stand one under the other to compare (owner, 2026-12-28). */
export function PeriodGroup({ id, defaultOpen, openerName, head, cells, children }: Props) {
  const [open, setOpen] = useVisitState<boolean>(`player-row|${id}`, defaultOpen);
  return (
    <>
      <tbody className={styles["period-group"]}>
        <tr className={styles["period-row"]}>
          <Th scope="row" sticky>
            <span className={styles.opening}>
              <Opener id={id} open={open} name={openerName} toggle={() => setOpen(!open)} />
              {head}
            </span>
          </Th>
          {cells}
        </tr>
      </tbody>
      <Period.Provider value={{ id, open }}>{children}</Period.Provider>
    </>
  );
}
