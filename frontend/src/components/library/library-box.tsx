"use client";

// The library's box (T194): the two branches, and nothing to search. `ui/browse` draws it.
import { FilterBox } from "@/components/ui/browse/filter-box";
import { SPORT_LABEL } from "@/lib/labels";
import type { LibraryModel } from "@/lib/library/list";
import { LIBRARY_SPORTS, type LibrarySport, SPORT_LEGEND } from "@/lib/library/words";
import { paths } from "@/lib/routes";

type Filters = { q: string; show: number; sport: LibrarySport };

export function LibraryBox({ sport, counts }: Pick<LibraryModel, "sport" | "counts">) {
  return (
    <FilterBox<Filters>
      id="library"
      action={paths.library()}
      search={null}
      filters={{ q: "", show: 0, sport }}
      hrefOf={paths.library}
      // A press on the chosen branch keeps it: there is no "all".
      changed={(last, change) => ({ ...last, sport: change.sport ?? last.sport })}
      lists={[]}
      groups={[
        {
          name: "sport",
          legend: SPORT_LEGEND,
          chips: LIBRARY_SPORTS.map((value) => ({
            value,
            label: SPORT_LABEL[value],
            count: counts[value],
          })),
        },
      ]}
    />
  );
}
