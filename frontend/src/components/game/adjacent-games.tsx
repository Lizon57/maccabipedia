import { AdjacentNav } from "@/components/ui/adjacent-nav";
import type { GameLink, Sport } from "@/lib/api/types";
import { shortDate } from "@/lib/format";
import { links } from "@/lib/routes";

type Props = {
  /** "hero": in the hero's top row (48rem and up). "row": under the hero (below 48rem). */
  variant: "hero" | "row";
  sport: Sport;
  previous: GameLink | null;
  next: GameLink | null;
};

/** A game link: the date and the opponent only. No score and no result: they are on that
 * game's own page. The game page is always built; a missing route drops the link. */
function toItem(sport: Sport, game: GameLink) {
  const href = links.game(sport, game.id);
  if (href === null) return null;
  const date = <bdi dir="ltr">{shortDate(game.played_on)}</bdi>;
  return {
    href,
    heroMeta: date,
    heroTitle: game.opponent.name,
    rowTitle: game.opponent.name,
    rowMeta: date,
  };
}

/** The previous and next games, as the shared `AdjacentNav`. */
export function AdjacentGames({ variant, sport, previous, next }: Props) {
  return (
    <AdjacentNav
      label="משחקים סמוכים"
      variant={variant}
      words={{ previous: "הקודם", next: "הבא" }}
      previous={previous && toItem(sport, previous)}
      next={next && toItem(sport, next)}
    />
  );
}
