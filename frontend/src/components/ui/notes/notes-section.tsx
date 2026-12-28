import { SectionCard } from "@/components/ui/section-card";
import { NOTES_TITLE } from "@/lib/labels";
import { type Note, noteId } from "@/lib/notes/notes";
import { NoteBack } from "./note-back";
import styles from "./notes-section.module.css";

export const NOTES_HEADING = "notes-heading";

/** "הערות": every note of the page, at its end, each with a way back to its place. For paper, for
 * readers with no scripts and for screen readers; nothing on a page with no notes. */
export function NotesSection({ notes }: { notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <SectionCard id={NOTES_HEADING} title={NOTES_TITLE} card>
      <ol className={styles.list}>
        {notes.map((note) => (
          <li key={note.number} id={noteId(note.number)} className={styles.note}>
            {note.unplaced ? (
              <span className={styles.back}>{note.number}</span>
            ) : (
              <NoteBack number={note.number} />
            )}
            <span>{note.rich?.page ?? note.text}</span>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
