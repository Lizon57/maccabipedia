import { SectionCard, type SectionFolds } from "@/components/ui/section-card";
import type { SongModel } from "@/lib/song/model";
import type { SongNotes } from "@/lib/song/notes";
import styles from "./about.module.css";
import { Runs } from "./runs";

export const ABOUT_ID = "about-heading";

/** "על השיר": the text with its links and the numbers of its sources (footnotes, with the notes on
 * the words, at the page's end) and "מקור:" with the source link. */
export function AboutSection({
  about,
  notes,
  fold,
}: {
  about: NonNullable<SongModel["about"]>;
  notes: SongNotes;
  fold: SectionFolds;
}) {
  return (
    <SectionCard id={ABOUT_ID} title="על השיר" fold={fold}>
      <div className={styles.body}>
        {about.paragraphs.map((runs, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are a fixed list
          <p key={index} className={styles.paragraph}>
            <Runs runs={runs} notes={notes} />
          </p>
        ))}
        {about.source.length > 0 && (
          <p className={styles.paragraph}>
            מקור: <Runs runs={about.source} />
          </p>
        )}
      </div>
    </SectionCard>
  );
}
