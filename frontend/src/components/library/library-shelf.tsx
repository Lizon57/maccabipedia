import { Shelf } from "@/components/ui/browse/shelf";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { TicketGround } from "@/components/ui/tile/ticket-ground";
import type { LibraryTile } from "@/lib/library/tile";

/** A row of books and films, on the library page and under an item's. */
export function LibraryShelf({
  id,
  title,
  tiles,
}: {
  id: string;
  title: string;
  tiles: readonly LibraryTile[];
}) {
  return (
    <Shelf id={id} title={title} all={null}>
      {tiles.map((tile) => (
        <PosterTile
          key={tile.id}
          tile={tile}
          ground={<TicketGround picture={tile.cover?.src ?? null} focus={tile.cover?.position} />}
        />
      ))}
    </Shelf>
  );
}
