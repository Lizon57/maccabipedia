"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { type Games, useGamesList } from "@/components/ui/games-list/use-games-list";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { keepRows, type RowKey, toggleRow } from "@/lib/games-list/choice";
import type { OpponentModel, ViewModel } from "@/lib/opponent/model";
import { GAMES_HEADING } from "@/lib/opponent/section-ids";

type Scope = {
  model: OpponentModel;
  /** The chosen name's view (the view of all names when none is chosen). */
  view: ViewModel;
  /** The chosen rows of the balance table. */
  rows: readonly RowKey[];
  /** The games the choice leaves. */
  games: Games;
  chooseName: (name: string | null) => void;
  toggle: (key: RowKey) => void;
  clearRows: () => void;
};

const Choice = createContext<Scope | null>(null);

export function useOpponent(): Scope {
  const scope = useContext(Choice);
  if (scope === null) throw new Error("The opponent page's parts go inside an OpponentScope");
  return scope;
}

const rowKeys = (view: ViewModel): RowKey[] =>
  [...view.competitions, ...view.places].map((row) => row.key);

/** Holds the name and the rows the reader chose, for the parts of the page that follow them (the
 * hero's box and facts, the name toggle, the tables). The hero band and its art stay on the
 * server: only these parts are client components. The choice is kept for this visit, so Back
 * brings it back; a link or a reload starts clean (`useVisitState`). */
export function OpponentScope({ model, children }: { model: OpponentModel; children: ReactNode }) {
  const [chosen, setChosen] = useVisitState<string | null>("opponent-name", null);
  const [kept, setRows] = useVisitState<RowKey[]>("opponent-rows", []);
  const [all] = model.views;
  if (all === undefined) throw new Error("An opponent page has the view of all names");
  // A name the page no longer has (kept from another version of the data) is every name.
  const view = model.views.find((each) => each.name === chosen) ?? all;
  const name = view.name;
  // Rows kept from another version of the data, or of another name, are checked against this view.
  const rows = useMemo(() => keepRows(kept, rowKeys(view)), [kept, view]);

  const chooseName = useCallback(
    (next: string | null) => {
      const target = model.views.find((each) => each.name === next) ?? all;
      setChosen(target.name);
      setRows(keepRows(rows, rowKeys(target)));
    },
    [model.views, all, rows, setChosen, setRows],
  );
  const toggle = useCallback((key: RowKey) => setRows(toggleRow(rows, key)), [rows, setRows]);
  const clearRows = useCallback(() => setRows([]), [setRows]);
  const games = useGamesList({
    id: GAMES_HEADING,
    first: model.games,
    total: view.count,
    address: model.gamesAddress,
    sport: model.sport,
    name,
    rows,
  });

  // Not memoised: `games` is a new object at every render.
  const value = { model, view, rows, games, chooseName, toggle, clearRows };
  return <Choice.Provider value={value}>{children}</Choice.Provider>;
}
