import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import type { PlayerPhoto } from "@/lib/player/photo";
import styles from "./photo-card.module.css";

type Props = {
  photo: PlayerPhoto;
  /** The picture's own size: drawn at its shape, uncut (a book's cover, T194). */
  whole?: { width: number; height: number };
  /** Null: not known, and there is no foot. */
  count: string | null;
  word: string;
};

/** The player hero's photo card (T86): the profile photo in a yellow frame, a yellow foot under it
 * with the appearances ("309 הופעות", one text). The photo has an empty `alt`: the `<h1>` beside
 * it says the name. A player without a photo gets the `CountBox` instead. */
export function PhotoCard({ photo, whole, count, word }: Props) {
  return (
    <div className={styles.card}>
      {/* biome-ignore lint/performance/noImgElement: our own small file, through `lib/pictures.ts`; D21 */}
      <img
        className={cx(styles.photo, whole && styles.whole)}
        src={photo.src}
        alt=""
        width={whole?.width ?? 156}
        height={whole?.height ?? 156}
        decoding="async"
        style={{ "--photo-position": photo.position } as CSSProperties}
      />
      {count !== null && (
        <p className={styles.foot}>
          <span className={styles.number}>{count}</span> <span className={styles.word}>{word}</span>
        </p>
      )}
    </div>
  );
}
