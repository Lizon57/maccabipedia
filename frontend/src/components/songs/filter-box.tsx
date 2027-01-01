"use client";

// The songs portal's box: what it filters by. `ui/browse` draws it and changes the address.
import { FilterBox } from "@/components/ui/browse/filter-box";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { paths } from "@/lib/routes";
import { type Filters, KIND_CHIP_LABEL, KINDS } from "@/lib/songs/filters";
import type { SeasonOption, SongCounts } from "@/lib/songs/select";

type Props = {
  filters: Filters;
  counts: SongCounts;
  seasons: readonly SeasonOption[];
  organisations: readonly string[];
};

export function SongsBox({ filters, counts, seasons, organisations }: Props) {
  return (
    <FilterBox<Filters>
      id="songs"
      action="/songs#results"
      search={{ label: "חיפוש שיר", placeholder: "שם השיר, המנגינה או הזמר" }}
      filters={filters}
      hrefOf={paths.songs}
      lists={[
        { name: "season", label: "עונה", all: "כל העונות", options: seasons },
        {
          name: "org",
          label: "ארגון",
          all: "כל הארגונים",
          options: organisations.map((name) => ({ value: name, label: name })),
        },
      ]}
      groups={[
        {
          name: "kind",
          legend: "סוג השיר",
          chips: KINDS.map((kind) => ({
            value: kind,
            label: KIND_CHIP_LABEL[kind],
            count: counts.kind[kind],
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
