import { CollectTile } from "@/components/ui/collect/collect-tiles";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import { itemsWord, photosWord } from "@/lib/labels";
import type { AlbumModel } from "@/lib/player/album";
import styles from "./album-section.module.css";
import { SongTile } from "./song-tile";

export const ALBUM_HEADING = "album-heading";

/** "מהיציע והאלבום" (T51): up to three tiles in one row, the song, the stickers and cards, the
 * photos. A tile with nothing is not here; the rest share the row. The title says what is
 * in the row. Folds like the collectibles on the season page. */
export function AlbumSection({ model }: { model: AlbumModel }) {
  const { song, tiles } = model;
  return (
    <SectionCard id={ALBUM_HEADING} title={model.title} fold={{ count: null }}>
      <ul
        className={cx(
          styles.row,
          song !== null && styles["with-song"],
          styles[`tiles-${tiles.length}`],
        )}
      >
        {song !== null && <SongTile song={song} />}
        {tiles.map((tile) => (
          <CollectTile
            key={tile.kind}
            kind={tile.kind}
            name={tile.name}
            count={tile.count}
            unit={tile.kind === "photo" ? photosWord : itemsWord}
          />
        ))}
      </ul>
    </SectionCard>
  );
}
