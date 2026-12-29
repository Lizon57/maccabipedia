import type { ReactNode } from "react";
import { ListWait } from "@/components/ui/waiting/list-wait";
import { FAIL_FILTERED_TEXT, FAIL_TEXT, PLAYERS_FAIL_TITLE, PLAYERS_WAIT } from "@/lib/labels";

/** The loader of a tab's content: a move to another tab, branch or filter is a change of the
 * address's query only. "עוד שחקנים" (`show`) keeps the rows on screen. */
export function PlayersWait({
  filtered = false,
  tiles = false,
  children,
}: {
  filtered?: boolean;
  /** The list's tiles, as the grey shapes over it. */
  tiles?: boolean;
  children: ReactNode;
}) {
  return (
    <ListWait
      text={PLAYERS_WAIT}
      failure={{
        title: PLAYERS_FAIL_TITLE,
        text: filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT,
      }}
      keep={["show"]}
      shapes={tiles ? "tiles" : "cards"}
    >
      {children}
    </ListWait>
  );
}
