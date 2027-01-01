import { Results } from "@/components/ui/browse/results";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { SongGround } from "@/components/ui/tile/song-ground";
import { paths } from "@/lib/routes";
import { cardId, type SongsResultsModel } from "@/lib/songs/model";

/** The songs the filters pick. */
export function SongResults({ model }: { model: SongsResultsModel }) {
  return (
    <Results
      model={model}
      clearHref={paths.songs()}
      words={{
        empty: {
          title: "לא מצאנו שיר כזה",
          text: "אפשר לחפש גם לפי המנגינה המקורית או לנקות את הסינון.",
          all: "לכל השירים",
        },
        more: "עוד שירים",
      }}
      tile={(tile) => (
        <PosterTile
          key={tile.id}
          id={cardId(tile)}
          tile={tile}
          ground={<SongGround picture={tile.picture} />}
        />
      )}
    />
  );
}
