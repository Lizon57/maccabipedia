import { Disclaimer } from "@/components/ui/disclaimer";
import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { SectionFolds } from "@/components/ui/section-card";
import type { Note } from "@/lib/notes/notes";
import type { SongModel } from "@/lib/song/model";
import type { SongNotes } from "@/lib/song/notes";
import { AboutSection } from "./about-section";
import { ExtraSection } from "./extras-section";
import { Runs } from "./runs";
import { SongHero } from "./song-hero";
import styles from "./song-view.module.css";
import { VideosSection } from "./videos-section";
import { WordsSection } from "./words-section";

/** The song's notes for the shared footnotes, each with its links. */
function footnotes(all: SongNotes): Note[] {
  return all.notes.map(({ number, text, runs, placed }) => ({
    number,
    text,
    rich: {
      page: <Runs runs={runs} notes={all} />,
      margin: <Runs runs={runs} notes={all} tabIndex={-1} />,
    },
    unplaced: !placed,
  }));
}

/** The whole song page under the header: the hero, the wiki's disclaimer, then the words beside a
 * column of the rest (on phones one after the other: words, performances, about, extras). With
 * nothing for the second column the words take the full width. The notes come last. */
export function SongView({ model }: { model: SongModel }) {
  const { words, videos, about, extras } = model;
  const hasSide = videos.length > 0 || about !== null || extras.length > 0;
  const notes = footnotes(model.notes);
  // Beside one another from 48rem the sections fold on a phone only (T117).
  const fold: SectionFolds = words !== null && hasSide ? "phone" : true;
  return (
    <PageNotes notes={notes}>
      <SongHero model={model} />
      <NotesFrame notes={notes}>
        <PageColumn>
          <PageSections className={styles.body}>
            <Disclaimer />
            <div className={words !== null && hasSide ? styles.duo : styles.solo}>
              {words !== null && <WordsSection words={words} fold={fold} />}
              {hasSide && (
                <div className={styles.side}>
                  <VideosSection videos={videos} fold={fold} />
                  {about !== null && <AboutSection about={about} notes={model.notes} fold={fold} />}
                  {extras.map((extra) => (
                    <ExtraSection key={extra.id} extra={extra} fold={fold} />
                  ))}
                </div>
              )}
            </div>
            <NotesSection notes={notes} />
          </PageSections>
        </PageColumn>
      </NotesFrame>
    </PageNotes>
  );
}
