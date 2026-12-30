import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import { SongCard } from "@/components/ui/song-card";
import { TileRow, TileRowArrows, TileRowScope } from "@/components/ui/tile-row";
import type { SongRow } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { paths } from "@/lib/routes";
import { type ShelfModel, shelfId } from "@/lib/songs/shelves";
import styles from "./shelf.module.css";

type Props = {
  shelf: ShelfModel;
  pictureOf: (song: SongRow) => string | null;
};

/** One shelf of the portal: a blue bar with its name, "כל השירים (N)" and the row's two arrows,
 * then up to ten cards in a tile row (arrows, swipe). It links to an address and knows nothing of
 * the filter box. */
export function ShelfView({ shelf, pictureOf }: Props) {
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
            {shelf.songs.map((song) => (
              <li key={song.id}>
                <SongCard song={song} picture={pictureOf(song)} />
              </li>
            ))}
          </TileRow>
        </div>
      </SectionCard>
    </TileRowScope>
  );
}
