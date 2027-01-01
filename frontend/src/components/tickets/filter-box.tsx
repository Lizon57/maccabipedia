"use client";

// The tickets portal's box: what it filters by. `ui/browse` draws it and changes the address.
import { FilterBox } from "@/components/ui/browse/filter-box";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { paths } from "@/lib/routes";
import { changed, type Filters, GROUPS, KINDS } from "@/lib/tickets/filters";
import type { TicketsModel } from "@/lib/tickets/model";
import { GROUP_CHIP_LABEL, KIND_CHIP_LABEL } from "@/lib/tickets/words";

type Props = Pick<TicketsModel, "filters" | "counts" | "seasons" | "opponents">;

export function TicketsBox({ filters, counts, seasons, opponents }: Props) {
  return (
    <FilterBox<Filters>
      id="tickets"
      action="/tickets#results"
      search={{ label: "חיפוש כרטיס", placeholder: "יריבה, עונה או תאריך" }}
      filters={filters}
      hrefOf={paths.tickets}
      changed={changed}
      lists={[
        { name: "season", label: "עונה", all: "כל העונות", options: seasons },
        { name: "opponent", label: "יריבה", all: "כל היריבות", options: opponents },
      ]}
      groups={[
        {
          name: "kind",
          legend: "סוג הפריט",
          chips: KINDS.map((kind) => ({
            value: kind,
            label: KIND_CHIP_LABEL[kind],
            count: counts.kind[kind],
          })),
        },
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
