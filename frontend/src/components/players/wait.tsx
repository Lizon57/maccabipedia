import type { ReactNode } from "react";
import { ListWait } from "@/components/ui/list-wait";
import {
  PLAYERS_FAIL_FILTERED_TEXT,
  PLAYERS_FAIL_TEXT,
  PLAYERS_FAIL_TITLE,
  PLAYERS_WAIT,
} from "@/lib/labels";

/** The loader of a tab's content: a move to another tab, branch or filter is a change of the
 * address's query only. "עוד שחקנים" (`show`) keeps the rows on screen. */
export function PlayersWait({
  filtered = false,
  rows = false,
  children,
}: {
  filtered?: boolean;
  rows?: boolean;
  children: ReactNode;
}) {
  return (
    <ListWait
      text={PLAYERS_WAIT}
      failure={{
        title: PLAYERS_FAIL_TITLE,
        text: filtered ? PLAYERS_FAIL_FILTERED_TEXT : PLAYERS_FAIL_TEXT,
      }}
      keep={["show"]}
      shapes={rows ? "rows" : "cards"}
    >
      {children}
    </ListWait>
  );
}
