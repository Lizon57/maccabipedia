import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { SongGround } from "@/components/ui/tile/song-ground";
import { TileRow, TileRowArrows, TileRowScope } from "@/components/ui/tile-row";
import { formatNumber } from "@/lib/format";
import { paths } from "@/lib/routes";
import type { ShelfViewModel } from "@/lib/songs/model";
import { shelfId } from "@/lib/songs/shelves";
import styles from "./shelf.module.css";

type Props = {
  shelf: ShelfViewModel;
};

/** One shelf of the portal: a blue bar with its name, "כל השירים (N)" and the row's two arrows,
 * then up to ten tiles in a tile row (arrows, swipe). It links to an address and knows nothing of
 * the filter box. */
export function ShelfView({ shelf }: Props) {
  const all = shelf.all;
  return (
    <TileRowScope>
      <SectionCard
        id={shelfId(shelf.key)}
        title={shelf.title}
        action={
          <>
            {all !== null && (
              <SiteLink href={paths.songs(all.address)} className={styles.all}>
                כל השירים ({formatNumber(all.count)})
              </SiteLink>
            )}
            <TileRowArrows label={shelf.title} />
          </>
        }
      >
        <div className={styles.shelf}>
          <TileRow label={shelf.title}>
            {shelf.tiles.map((tile) => (
              <PosterTile
                key={tile.id}
                tile={tile}
                ground={<SongGround picture={tile.picture} />}
              />
            ))}
          </TileRow>
        </div>
      </SectionCard>
    </TileRowScope>
  );
}
