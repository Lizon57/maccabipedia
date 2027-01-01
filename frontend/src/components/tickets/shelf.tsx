import { Shelf } from "@/components/ui/browse/shelf";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { TicketGround } from "@/components/ui/tile/ticket-ground";
import type { ShelfViewModel } from "@/lib/tickets/model";
import { shelfId } from "@/lib/tickets/shelves";

/** One shelf of the portal, with its "all" link and up to ten items. */
export function TicketShelf({ shelf: { key, title, all, tiles } }: { shelf: ShelfViewModel }) {
  return (
    <Shelf id={shelfId(key)} title={title} all={all}>
      {tiles.map((tile) => (
        <PosterTile
          key={tile.id}
          tile={tile}
          picture={tile.view}
          ground={<TicketGround picture={tile.picture?.src ?? null} />}
        />
      ))}
    </Shelf>
  );
}
