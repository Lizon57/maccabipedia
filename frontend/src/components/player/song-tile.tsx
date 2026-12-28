import { ClefArt } from "@/components/ui/clef-art";
import { SiteLink } from "@/components/ui/site-link";
import type { SongTile as SongTileModel } from "@/lib/player/album";
import styles from "./song-tile.module.css";

/** The muted line under the name: the tune, its performer and the season. A name may be Latin, so
 * it is isolated; the season reads left to right. */
function Line({ line }: { line: NonNullable<SongTileModel["line"]> }) {
  return (
    <span className={styles.line}>
      {line.map((part, i) => {
        const key = `${i}-${part.text}`;
        if (part.kind === "name") return <bdi key={key}>{part.text}</bdi>;
        if (part.kind === "quoted") {
          return (
            <span key={key} className={styles.quoted}>
              ״<bdi>{part.text}</bdi>״
            </span>
          );
        }
        if (part.kind === "season") {
          return (
            <bdi key={key} dir="ltr">
              {part.text}
            </bdi>
          );
        }
        return part.text;
      })}
    </span>
  );
}

/** The player's song as a tile of the album row, one link to the song's page: a label, the name in
 * yellow, the tune it is sung to, and at the end side the song's still, or the treble clef when we
 * hold none. Its height is a minimum: a long name wraps and the row grows with it. */
export function SongTile({ song }: { song: SongTileModel }) {
  return (
    <li className={styles.item}>
      <SiteLink href={song.href} className={styles.tile}>
        <span className={styles.text}>
          <span className={styles.label}>{song.label}</span>
          <span className={styles.name}>
            <bdi>{song.name}</bdi>
          </span>
          {song.line !== null && <Line line={song.line} />}
        </span>
        <span className={styles.picture} aria-hidden="true">
          {song.still === null ? (
            <span className={styles.clef}>
              <ClefArt />
            </span>
          ) : (
            // biome-ignore lint/performance/noImgElement: our own small files in public/, through `pictureUrl`; D21
            <img src={song.still} alt="" width={320} height={180} loading="lazy" decoding="async" />
          )}
        </span>
      </SiteLink>
    </li>
  );
}
