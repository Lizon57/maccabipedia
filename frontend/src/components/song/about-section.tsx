import { SectionCard } from "@/components/ui/section-card";
import type { SongPage } from "@/lib/api/types";
import type { SongNotes } from "@/lib/song/notes";
import styles from "./about.module.css";
import { Runs } from "./runs";

export const ABOUT_ID = "about-heading";

/** Whether "על השיר" has anything to show. */
export function hasAbout(page: SongPage): boolean {
  return page.about.length > 0 || page.source_link.length > 0;
}

/** "על השיר": the text with its links and the numbers of its sources (footnotes, with the notes on
 * the words, at the page's end) and "מקור:" with the source link. */
export function AboutSection({ page, notes }: { page: SongPage; notes: SongNotes }) {
  return (
    <SectionCard id={ABOUT_ID} title="על השיר">
      <div className={styles.body}>
        {page.about.map((runs, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are a fixed list
          <p key={index} className={styles.paragraph}>
            <Runs runs={runs} notes={notes} />
          </p>
        ))}
        {page.source_link.length > 0 && (
          <p className={styles.paragraph}>
            מקור: <Runs runs={page.source_link} />
          </p>
        )}
      </div>
    </SectionCard>
  );
}
