import type { AdjacentItem } from "@/components/ui/adjacent-card";
import { AdjacentNav } from "@/components/ui/adjacent-nav";
import type { SeasonRef, Sport } from "@/lib/api/types";
import { links } from "@/lib/routes";

type Props = {
  /** "hero": in the hero's top row (48rem and up). "row": under the hero (below 48rem). */
  variant: "hero" | "row";
  sport: Sport;
  previous: SeasonRef | null;
  next: SeasonRef | null;
};

/** A season link: line 2 is the label (hero) or "עונת <label>" (phone row). The label's slash
 * stays in left-to-right order. */
function toItem(sport: Sport, season: SeasonRef): AdjacentItem | null {
  const href = links.season(sport, season.slug);
  if (href === null) return null;
  const label = <bdi dir="ltr">{season.label}</bdi>;
  return {
    href,
    heroMeta: null,
    heroTitle: label,
    rowTitle: <>עונת {label}</>,
    rowMeta: null,
  };
}

/** The previous and next seasons, as the shared `AdjacentNav`. */
export function AdjacentSeasons({ variant, sport, previous, next }: Props) {
  return (
    <AdjacentNav
      label="עונות סמוכות"
      variant={variant}
      words={{ previous: "העונה הקודמת", next: "העונה הבאה" }}
      previous={previous && toItem(sport, previous)}
      next={next && toItem(sport, next)}
    />
  );
}
