import type { ReactNode } from "react";
import { NameLink } from "@/components/ui/links/name-link";
import type { ResultName } from "@/lib/api/types";
import { RESULT_LABEL } from "@/lib/labels";
import type { TileModel } from "@/lib/tile";
import styles from "./poster-tile.module.css";
import { TileWords } from "./words";

/** The letter after a score (the owner, 2027-01-01); a screen reader hears the word. */
const RESULT_LETTER: Record<ResultName, string> = { win: "(נ)", draw: "(ת)", loss: "(ה)" };

/** A thing as a poster (T54): a ground that fills the square, its badges and one large number at
 * the top, the name and a line at the foot, each with the side's word across from it (T183). The
 * whole tile is the link, when it leads anywhere. */
export function PosterTile({
  id,
  tile,
  ground,
  picture,
}: {
  /** For the focus after "עוד"; a song may stand on two shelves, so a shelf gives none. */
  id?: string;
  tile: TileModel;
  ground: ReactNode;
  /** The picture the viewer opens in place of the tile's link (T186). */
  picture?: string;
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
        <div className={styles.row}>
          <h3 id={id} tabIndex={-1} className={styles.name}>
            <NameLink href={tile.href} cover picture={picture}>
              {tile.name}
            </NameLink>
          </h3>
          {tile.side?.top && (
            <p className={styles.top}>
              <TileWords words={tile.side.top} />
              {tile.side.result && (
                <>
                  <span className={styles.letter} aria-hidden="true">
                    {RESULT_LETTER[tile.side.result]}
                  </span>
                  <span className="sr-only"> {RESULT_LABEL[tile.side.result]}</span>
                </>
              )}
            </p>
          )}
        </div>
        <div className={styles.row}>
          <p className={styles.line}>
            <TileWords words={tile.line} />
          </p>
          {tile.side?.foot && (
            <p className={styles.foot}>
              <TileWords words={tile.side.foot} />
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
