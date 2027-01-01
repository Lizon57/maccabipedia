"use client";

// The tickets and posters portals' box: what it filters by. `ui/browse` draws it and changes the address.
import { FilterBox } from "@/components/ui/browse/filter-box";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { changed, type Filters, GROUPS } from "@/lib/tickets/filters";
import type { TicketsModel } from "@/lib/tickets/model";
import { PORTALS } from "@/lib/tickets/portals";
import { GROUP_CHIP_LABEL, KIND_CHIP_LABEL } from "@/lib/tickets/words";

type Props = Pick<TicketsModel, "portal" | "filters" | "counts" | "seasons" | "opponents">;

export function TicketsBox({ portal, filters, counts, seasons, opponents }: Props) {
  const { action, searchLabel, path, kinds } = PORTALS[portal];
  const kindChips = {
    name: "kind",
    legend: "סוג הפריט",
    chips: kinds.map((kind) => ({
      value: kind,
      label: KIND_CHIP_LABEL[kind],
      count: counts.kind[kind],
    })),
  };
  return (
    <FilterBox<Filters>
      id={portal}
      action={action}
      search={{ label: searchLabel, placeholder: "יריבה, עונה או תאריך" }}
      filters={filters}
      hrefOf={path}
      changed={changed}
      lists={[
        { name: "season", label: "עונה", all: "כל העונות", options: seasons },
        { name: "opponent", label: "יריבה", all: "כל היריבות", options: opponents },
      ]}
      groups={[
        ...(kinds.length === 0 ? [] : [kindChips]),
        {
          name: "group",
          legend: "סוג המפעל",
          chips: GROUPS.map((group) => ({
            value: group,
            label: GROUP_CHIP_LABEL[group],
            count: counts.group[group],
          })),
        },
        {
          name: "sport",
          legend: "ענף",
          chips: SPORTS.map((sport) => ({
            value: sport,
            label: SPORT_LABEL[sport],
            count: counts.sport[sport],
          })),
        },
      ]}
    />
  );
}
