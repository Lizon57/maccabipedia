import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import type { TileLook, TileModel } from "@/lib/tile";
import { PosterTile } from "./poster-tile";
import { ScoreboardTile } from "./scoreboard-tile";
import styles from "./tiles.module.css";

/** The tiles of a portal's list, in a grid, in the look the page names. `idOf`: where the focus
 * goes after "עוד"; `groundOf`: what a poster is drawn over. */
export function Tiles({
  tiles,
  look,
  idOf,
  groundOf,
}: {
  tiles: readonly TileModel[];
  look: TileLook;
  idOf: (id: number) => string;
  groundOf: (id: number) => ReactNode;
}) {
  return (
    <ul className={cx(styles.tiles, look === "poster" && styles.posters)}>
      {tiles.map((tile) =>
        look === "poster" ? (
          <PosterTile key={tile.id} id={idOf(tile.id)} tile={tile} ground={groundOf(tile.id)} />
        ) : (
          <ScoreboardTile key={tile.id} id={idOf(tile.id)} tile={tile} />
        ),
      )}
    </ul>
  );
}
