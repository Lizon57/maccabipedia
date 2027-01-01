import { Results } from "@/components/ui/browse/results";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { TicketGround } from "@/components/ui/tile/ticket-ground";
import { cardId, type TicketsResultsModel } from "@/lib/tickets/model";

/** The tickets and season cards the filters pick. */
export function TicketResults({
  model,
  clearHref,
}: {
  model: TicketsResultsModel;
  clearHref: string;
}) {
  return (
    <Results
      model={model}
      clearHref={clearHref}
      words={{
        empty: {
          title: "לא מצאנו כרטיס כזה",
          text: "אפשר לחפש לפי יריבה, עונה או תאריך, או לנקות את הסינון.",
          all: "לכל הכרטיסים",
        },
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
