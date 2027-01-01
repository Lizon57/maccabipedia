import type { ReactNode } from "react";
import { NameLink } from "@/components/ui/links/name-link";
import type { TileModel } from "@/lib/tile";
import styles from "./poster-tile.module.css";
import { TileWords } from "./words";

/** A thing as a poster (T54): a ground that fills the square, its badges and one large number at
 * the top, the name and a line at the foot. The whole tile is the link, when it leads anywhere. */
export function PosterTile({
  id,
  tile,
  ground,
}: {
  /** For the focus after "עוד"; a song may stand on two shelves, so a shelf gives none. */
  id?: string;
  tile: TileModel;
  ground: ReactNode;
}) {
  const [big] = tile.numbers;
  return (
    <li className={styles.tile}>
      {ground}
      <div className={styles.head}>
        {big !== undefined && (
          <p className={styles.big}>
            <b>{big.value}</b> <span>{big.word}</span>
          </p>
        )}
        {tile.badges.map((badge) => (
          <span key={badge} className={styles.badge}>
            {badge}
          </span>
        ))}
      </div>
      <div className={styles.words}>
        <h3 id={id} tabIndex={-1} className={styles.name}>
          <NameLink href={tile.href} cover>
            {tile.name}
          </NameLink>
        </h3>
        <p className={styles.line}>
          <TileWords words={tile.line} />
        </p>
      </div>
    </li>
  );
}
