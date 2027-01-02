"use client";

import { createContext, type ReactNode, useContext } from "react";
import { DropRow } from "@/components/ui/drop-row";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { SQUAD_HEADING } from "@/lib/season/section-ids";
import type { SquadOriginModel } from "@/lib/season/squad";
import styles from "./squad-section.module.css";

type Origin = keyof SquadOriginModel["counts"] | null;
type Chosen = { origin: Origin; choose: (origin: Origin) => void };

const OriginContext = createContext<Chosen>({ origin: null, choose: () => {} });

export const useSquadOrigin = (): Origin => useContext(OriginContext).origin;

/** Holds "שחקן בית או זר" for the section's bar, its drop-down and its rows (T197): not in the
 * address, kept on Back. */
export function SquadOrigin({ children }: { children: ReactNode }) {
  const [origin, choose] = useVisitState<Origin>("squad-origin", null);
  return <OriginContext value={{ origin, choose }}>{children}</OriginContext>;
}

/** The count on the closed bar: of the players the choice leaves. */
export function SquadCount({ total, origin }: { total: string; origin: SquadOriginModel }) {
  const chosen = useSquadOrigin();
  return chosen === null ? total : origin.counts[chosen];
}

export function SquadOriginDrop({ model: { drop } }: { model: SquadOriginModel }) {
  const { origin, choose } = useContext(OriginContext);
  return (
    <DropRow
      drops={[drop]}
      className={styles.filter}
      local={{
        chosen: origin ?? "",
        // without scripts nothing filters and the row is not shown: its links stay on the section
        href: `#${SQUAD_HEADING}`,
        press(value, event) {
          event.preventDefault();
          choose((value || null) as Origin);
        },
      }}
    />
  );
}
