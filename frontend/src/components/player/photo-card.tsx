import type { CSSProperties } from "react";
import type { PlayerPhoto } from "@/lib/player/photo";
import styles from "./photo-card.module.css";

type Props = { photo: PlayerPhoto; count: string; word: string };

/** The player hero's photo card (T86): the profile photo in a yellow frame, a yellow foot under it
 * with the appearances ("309 הופעות", one text). The photo has an empty `alt`: the `<h1>` beside
 * it says the name. A player without a photo gets the `CountBox` instead. */
export function PhotoCard({ photo, count, word }: Props) {
  return (
    <div className={styles.card}>
      {/* biome-ignore lint/performance/noImgElement: our own small file in public/, through `playerPhotoUrl`; D21 */}
      <img
        className={styles.photo}
        src={photo.src}
        alt=""
        width={156}
        height={156}
        decoding="async"
        style={{ "--photo-position": photo.position } as CSSProperties}
      />
      <p className={styles.foot}>
        <span className={styles.number}>{count}</span> <span className={styles.word}>{word}</span>
      </p>
    </div>
  );
}
