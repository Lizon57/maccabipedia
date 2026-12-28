import { SiteLink } from "@/components/ui/links/site-link";
import type { SongRow } from "@/lib/api/types";
import { paths } from "@/lib/routes";
import { cardFacts } from "@/lib/songs/card";
import { ClefArt } from "./clef-art";
import styles from "./song-card.module.css";

type Props = {
  song: SongRow;
  /** The address of the song's small picture, or null: the treble clef on blue. */
  picture: string | null;
  /** An id for the card's link, when something must find it (the focus after "עוד שירים"). A
   * song may stand on two shelves, so a shelf gives none. */
  id?: string;
  /** Badges to leave out: in a list of one season, branch or organisation the badge would say the
   * same on every card. */
  without?: Partial<Record<"season" | "sport" | "organisation", boolean>>;
};

/** A song as a card, one link to its page (the portal's shelves and results; the organisation
 * and other lists of songs reuse it): the picture with its badges (season, sport,
 * organisation; an unknown one is left out), the name, and the kind under it. Pictures load as they near the screen. */
export function SongCard({ song, picture, id, without = {} }: Props) {
  const { season, sport, organisation, kind } = cardFacts(song);
  return (
    <SiteLink href={paths.song(song.id)} className={styles.card} id={id}>
      <span className={styles.thumb}>
        {picture === null ? (
          <span className={styles.clef}>
            <ClefArt />
          </span>
        ) : (
          // biome-ignore lint/performance/noImgElement: our own small files in public/, through `pictureUrl`; D21
          <img src={picture} alt="" width={320} height={180} loading="lazy" decoding="async" />
        )}
        <span className={styles.badges}>
          {!without.season && season !== null && (
            <span className={styles.badge}>
              <bdi dir="ltr">{season}</bdi>
            </span>
          )}
          {!without.sport && <span className={styles.badge}>{sport}</span>}
          {!without.organisation && organisation !== null && (
            <span className={styles.badge}>{organisation}</span>
          )}
        </span>
      </span>
      <span className={styles.name}>{song.name}</span>
      <span className={styles.meta}>{kind}</span>
    </SiteLink>
  );
}
