"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { RecordContext, rowKeys, useRecordChoice } from "@/components/ui/record-page/record-scope";
import { keepRows } from "@/lib/games-list/choice";
import type { OpponentModel, ViewModel } from "@/lib/opponent/model";
import { OPPONENT_IDS } from "@/lib/opponent/section-ids";

type Scope = {
  model: OpponentModel;
  /** The chosen name's view (the view of all names when none is chosen). */
  view: ViewModel;
  chooseName: (name: string | null) => void;
};

const Name = createContext<Scope | null>(null);

export function useOpponent(): Scope {
  const scope = useContext(Name);
  if (scope === null) throw new Error("The opponent page's parts go inside an OpponentScope");
  return scope;
}

/** Holds the name the reader chose and, by the record's scope, the rows, for the parts of the page
 * that follow them (the hero's box and facts, the name toggle, the tables). The hero band and its
 * art stay on the server: only these parts are client components. The choice is kept for this
 * visit, so Back brings it back; a link or a reload starts clean (`useVisitState`). */
export function OpponentScope({ model, children }: { model: OpponentModel; children: ReactNode }) {
  const [chosen, setChosen] = useVisitState<string | null>("opponent-name", null);
  const [all] = model.views;
  if (all === undefined) throw new Error("An opponent page has the view of all names");
  // A name the page no longer has (kept from another version of the data) is every name.
  const view = model.views.find((each) => each.name === chosen) ?? all;
  const page = useMemo(
    () => ({
      sport: model.sport,
      hasDraw: model.hasDraw,
      scoredLabel: model.scoredLabel,
      ids: OPPONENT_IDS,
      firstGames: model.games,
      gamesAddress: model.gamesAddress,
      seasonsHref: model.seasonsHref,
    }),
    [model],
  );
  const choice = useRecordChoice({ page, view, name: view.name, visitKey: "opponent-rows" });
  const { rows, setRows } = choice;

  const chooseName = useCallback(
    (next: string | null) => {
      const target = model.views.find((each) => each.name === next) ?? all;
      setChosen(target.name);
      setRows(keepRows(rows, rowKeys(target)));
    },
    [model.views, all, rows, setChosen, setRows],
  );

  const value = useMemo(() => ({ model, view, chooseName }), [model, view, chooseName]);
  return (
    <Name.Provider value={value}>
      <RecordContext page={page} choice={choice}>
        {children}
      </RecordContext>
    </Name.Provider>
  );
}
