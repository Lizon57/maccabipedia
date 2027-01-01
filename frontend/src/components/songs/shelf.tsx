import { Shelf } from "@/components/ui/browse/shelf";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { SongGround } from "@/components/ui/tile/song-ground";
import { formatNumber } from "@/lib/format";
import { paths } from "@/lib/routes";
import type { ShelfViewModel } from "@/lib/songs/model";
import { shelfId } from "@/lib/songs/shelves";

/** One shelf of the portal, with "כל השירים (N)" and up to ten songs. */
export function SongShelf({ shelf: { key, title, all, tiles } }: { shelf: ShelfViewModel }) {
  return (
    <Shelf
      id={shelfId(key)}
      title={title}
      all={
        all === null
          ? null
          : { href: paths.songs(all.address), label: `כל השירים (${formatNumber(all.count)})` }
      }
    >
      {tiles.map((tile) => (
        <PosterTile key={tile.id} tile={tile} ground={<SongGround picture={tile.picture} />} />
      ))}
    </Shelf>
  );
}
