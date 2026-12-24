import { SectionCard } from "@/components/ui/section-card";
import type { SongPage } from "@/lib/api/types";
import styles from "./about.module.css";
import { firstSourceMarks, Runs } from "./runs";

export const ABOUT_ID = "about-heading";

/** A no-break space: the way-back arrow stays on the line of the text's last word. */
const NBSP = "\u00A0";

/** Whether "על השיר" has anything to show. */
export function hasAbout(page: SongPage): boolean {
  return (
    page.about.length > 0 ||
    page.line_notes.length > 0 ||
    page.sources.length > 0 ||
    page.source_link.length > 0
  );
}

/** "על השיר": the text with its links and footnote marks, the notes on lines of the words (each
 * with its way back to its line), the sources (each with its way back to its first mark) and, at
 * the end, "מקור:" with the source link. */
export function AboutSection({ page }: { page: SongPage }) {
  const marks = firstSourceMarks([...page.about, ...page.line_notes.map((note) => note.runs)]);
  const markedSources = new Set([...marks].map((run) => run.source));
  const notedLines = new Set(page.stanzas.flat().flatMap((line) => line.notes));
  return (
    <SectionCard id={ABOUT_ID} title="על השיר" bar>
      <div className={styles.body}>
        {page.about.map((runs, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are a fixed list
          <p key={index} className={styles.paragraph}>
            <Runs runs={runs} marks={marks} />
          </p>
        ))}
        {page.line_notes.length > 0 && (
          <>
            <h3 className={styles.title}>הערות על שורות</h3>
            <ol className={styles.notes}>
              {page.line_notes.map((note) => (
                <li key={note.number} id={`note-${note.number}`} value={note.number}>
                  <Runs runs={note.runs} marks={marks} />
                  {notedLines.has(note.number) && (
                    <>
                      {NBSP}
                      <a
                        className={styles.back}
                        href={`#note-ref-${note.number}`}
                        aria-label={`חזרה לשורה ${note.number}`}
                      >
                        ↩
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
        {page.sources.length > 0 && (
          <>
            <h3 className={styles.title}>מקורות</h3>
            <ol className={styles.notes}>
              {page.sources.map((runs, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: sources are numbered by their place
                <li key={index} id={`source-${index + 1}`}>
                  <Runs runs={runs} />
                  {markedSources.has(index + 1) && (
                    <>
                      {NBSP}
                      <a
                        className={styles.back}
                        href={`#source-ref-${index + 1}`}
                        aria-label={`חזרה לטקסט, מקור ${index + 1}`}
                      >
                        ↩
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
        {page.source_link.length > 0 && (
          <p className={styles.paragraph}>
            מקור: <Runs runs={page.source_link} />
          </p>
        )}
      </div>
    </SectionCard>
  );
}
