import { Results } from "@/components/ui/browse/results";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { TicketGround } from "@/components/ui/tile/ticket-ground";
import { cardId, type TicketsResultsModel } from "@/lib/tickets/model";
import { PORTALS, type PortalKey } from "@/lib/tickets/portals";

/** The items the filters pick. */
export function TicketResults({
  portal,
  model,
  clearHref,
}: {
  portal: PortalKey;
  model: TicketsResultsModel;
  clearHref: string;
}) {
  return (
    <Results
      model={model}
      clearHref={clearHref}
      words={{
        empty: PORTALS[portal].empty,
        more: model.moreWord,
      }}
      tile={(tile) => (
        <PosterTile
          key={tile.id}
          id={cardId(tile)}
          tile={tile}
          picture={tile.view}
          ground={<TicketGround picture={tile.picture?.src ?? null} />}
        />
      )}
    />
  );
}
