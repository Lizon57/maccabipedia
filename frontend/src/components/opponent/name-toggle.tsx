"use client";

import { ToggleRow } from "@/components/ui/toggle-row";
import { formatNumber } from "@/lib/format";
import { NAMES_GROUP_LABEL } from "@/lib/labels";
import { useOpponent } from "./opponent-scope";

/** For a club that played under several names: "כל השמות" first and chosen, then each name with
 * its number of games. One choice at a time. It changes the box, the facts and the tables, never
 * the title or the country. */
export function NameToggle() {
  const { model, view, chooseName } = useOpponent();
  if (!model.hasNames) return null;
  return (
    <ToggleRow
      label={NAMES_GROUP_LABEL}
      items={model.views.map((each) => ({
        key: each.key,
        label: each.label,
        count: formatNumber(each.count),
      }))}
      chosen={view.key}
      onChoose={(key) => chooseName(model.views.find((each) => each.key === key)?.name ?? null)}
    />
  );
}
