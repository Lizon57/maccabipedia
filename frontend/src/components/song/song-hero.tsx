import { FactsList } from "@/components/ui/facts-list";
import { HeroBand } from "@/components/ui/hero-band";
import type { SongPage } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import {
  type Fact,
  KIND_LABEL,
  sameTune,
  songCrumbs,
  songFacts,
  splitName,
} from "@/lib/song/model";
import { StaffArt } from "./music-art";
import { PieceList, PieceView } from "./pieces";
import styles from "./song-hero.module.css";

export const SONG_TITLE_ID = "song-title";

/** `alone`: the last of an odd number, which has the row on a phone: its lines go into one. */
function FactValue({ fact, alone }: { fact: Fact; alone: boolean }) {
  return (
    <>
      <PieceView piece={fact.main} />
      {fact.below.map((piece, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
        <span key={index} className={cx(styles.below, alone && styles["in-row"])}>
          <PieceView piece={piece} />
        </span>
      ))}
    </>
  );
}

/** The top of the song page: the navy band with the music staff behind, the kind line and the
 * song's name (the `<h1>`), the facts bar and the songs on the same tune. */
export function SongHero({ page }: { page: SongPage }) {
  const { main, sub } = splitName(page.name);
  const same = sameTune(page);
  const items = songFacts(page).map((fact, index, all) => ({
    label: fact.label,
    value: <FactValue fact={fact} alone={index === all.length - 1 && index % 2 === 0} />,
  }));
  const hasFacts = items.length > 0;
  return (
    <HeroBand
      sport={page.sport}
      labelledBy={SONG_TITLE_ID}
      crumbs={songCrumbs(page)}
      accent={null}
      art={<StaffArt />}
      facts={
        hasFacts || same !== null ? (
          <div className={styles.facts}>
            {hasFacts && (
              <FactsList items={items} tone="navy" columns={{ phone: 2, wide: 6 }} spread="wide" />
            )}
            {same !== null && (
              <p className={`${styles.same} ${hasFacts ? styles["same-rule"] : ""}`}>
                <span className={styles["same-label"]}>{same.label}</span>{" "}
                <PieceList items={same.items} />
              </p>
            )}
          </div>
        ) : undefined
      }
    >
      <div className={styles.row}>
        <p className={styles.kind}>{KIND_LABEL[page.kind]}</p>
        <h1 id={SONG_TITLE_ID} className={styles.name}>
          {main}
          {sub !== null && " "}
          {sub !== null && (
            <small className={styles.sub}>
              <bdi>{sub}</bdi>
            </small>
          )}
        </h1>
      </div>
    </HeroBand>
  );
}
