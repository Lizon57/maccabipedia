"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { type Games, useGamesList } from "@/components/ui/games-list/use-games-list";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { keepRows, type RowKey, toggleRow } from "@/lib/games-list/choice";
import type { RecordPage, RecordViewModel } from "@/lib/record-page/model";

type Choice = {
  view: RecordViewModel;
  /** The chosen rows of the balance table. */
  rows: readonly RowKey[];
  /** The games the choice leaves. */
  games: Games;
  toggle: (key: RowKey) => void;
  clearRows: () => void;
};

export const rowKeys = (view: RecordViewModel): RowKey[] =>
  [...view.competitions, ...view.places].map((row) => row.key);

/** The rows the reader chose and the games they leave. The choice is kept for this visit, so Back
 * brings it back; a link or a reload starts clean (`useVisitState`). */
export function useRecordChoice({
  page,
  view,
  name,
  visitKey,
}: {
  page: RecordPage;
  view: RecordViewModel;
  /** The chosen name of a club; null: every name. */
  name: string | null;
  /** Under what the chosen rows are kept. */
  visitKey: string;
}): Choice & { setRows: (rows: RowKey[]) => void } {
  const [kept, setRows] = useVisitState<RowKey[]>(visitKey, []);
  // Rows kept from another version of the data, or of another view, are checked against this one.
  const rows = useMemo(() => keepRows(kept, rowKeys(view)), [kept, view]);
  const toggle = useCallback((key: RowKey) => setRows(toggleRow(rows, key)), [rows, setRows]);
  const clearRows = useCallback(() => setRows([]), [setRows]);
  const games = useGamesList({
    id: page.ids.games,
    first: page.firstGames,
    total: view.count,
    address: page.gamesAddress,
    sport: page.sport,
    name,
    rows,
  });
  return { view, rows, games, toggle, clearRows, setRows };
}

const Record = createContext<(RecordPage & Choice) | null>(null);

export function useRecord(): RecordPage & Choice {
  const record = useContext(Record);
  if (record === null) throw new Error("The record's sections go inside a RecordContext");
  return record;
}

export function RecordContext({
  page,
  choice,
  children,
}: {
  page: RecordPage;
  choice: Choice;
  children: ReactNode;
}) {
  // Not memoised: `games` is a new object at every render.
  return <Record.Provider value={{ ...page, ...choice }}>{children}</Record.Provider>;
}

/** The scope of a page with one view: only the balance table's rows are chosen. */
export function RecordScope({
  page,
  view,
  visitKey,
  children,
}: {
  page: RecordPage;
  view: RecordViewModel;
  visitKey: string;
  children: ReactNode;
}) {
  const choice = useRecordChoice({ page, view, name: null, visitKey });
  return (
    <RecordContext page={page} choice={choice}>
      {children}
    </RecordContext>
  );
}
