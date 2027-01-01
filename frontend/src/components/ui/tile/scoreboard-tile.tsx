import { NameLink } from "@/components/ui/links/name-link";
import type { TileModel } from "@/lib/tile";
import styles from "./scoreboard-tile.module.css";
import { TileWords } from "./words";

/** A thing with games, as a scoreboard (T54): its name, a small line, its numbers in boxes with the
 * first standing out, and one fact. The whole tile is the link, when it leads anywhere. */
export function ScoreboardTile({ id, tile }: { id: string; tile: TileModel }) {
  return (
    <li className={styles.tile}>
      <h3 id={id} tabIndex={-1} className={styles.name}>
        <NameLink href={tile.href} cover>
          {tile.name}
        </NameLink>
      </h3>
      <p className={styles.line}>
        <TileWords words={tile.line} />
      </p>
      <p className={styles.numbers}>
        {tile.numbers.map(({ value, word }) => (
          <span key={word} className={styles.box}>
            <b>{value}</b> <span>{word}</span>
          </span>
        ))}
      </p>
      {tile.fact !== null && (
        <p className={styles.fact}>
          <TileWords words={tile.fact} />
        </p>
      )}
    </li>
  );
}
