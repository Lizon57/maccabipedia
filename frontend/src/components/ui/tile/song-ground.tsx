// A song's poster ground (T54), in its own file with its own styles: `/songs` loads no other ground.
import { ClefArt } from "@/components/ui/clef-art";
import { PhotoGround } from "./photo-ground";
import styles from "./song-ground.module.css";

/** Pictures load as they near the screen. */
export function SongGround({ picture }: { picture: string | null }) {
  if (picture === null) {
    return (
      <span className={styles.clef}>
        <ClefArt />
      </span>
    );
  }
  return (
    <PhotoGround>
      {/* biome-ignore lint/performance/noImgElement: our own small files, through `lib/pictures.ts`; D21 */}
      <img src={picture} alt="" width={320} height={180} loading="lazy" decoding="async" />
    </PhotoGround>
  );
}
