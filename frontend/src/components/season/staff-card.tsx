import { NameLink } from "@/components/ui/links/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { CoachSilhouette } from "@/components/ui/player-icons";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import type { NoteNumbers } from "@/lib/notes/notes";
import { COACH_PLACE } from "@/lib/notes/places";
import { STAFF_HEADING } from "@/lib/season/section-ids";
import type { StaffCardModel } from "@/lib/season/squad";
import styles from "./staff-card.module.css";
import { WordsText } from "./words";

/** "הצוות המקצועי": a row per head coach (round silhouette, name, role and dates, record), then
 * the other roles. The form (one coach, several, with roles) only changes the layout. */
export function StaffCard({ model, notes }: { model: StaffCardModel; notes: NoteNumbers }) {
  return (
    <section className={cx(styles.card, styles[model.form])} aria-labelledby={STAFF_HEADING}>
      <h3 id={STAFF_HEADING} className={styles.title}>
        {model.title}
      </h3>
      <div className={styles.body}>
        {model.coaches.length > 0 && (
          <ul className={styles.coaches}>
            {model.coaches.map((coach, index) => (
              <li key={coach.key} className={styles.coach}>
                <CoachSilhouette />
                <div className={styles.text}>
                  <div className={styles.head}>
                    <strong className={styles.name}>
                      {coach.name === null ? (
                        <ValueOrUnknown value={null} />
                      ) : (
                        <NameLink href={coach.href} cover>
                          {coach.name}
                        </NameLink>
                      )}
                      {index === 0 && <NoteRef number={notes[COACH_PLACE]} />}
                    </strong>
                    <span className={styles.role}>
                      <WordsText words={coach.role} />
                    </span>
                  </div>
                  <p className={styles.record}>{coach.record}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {model.staff.length > 0 && (
          <ul className={styles.roles}>
            {model.staff.map((member) => (
              <li key={member.key} className={styles.member}>
                {member.role !== null && (
                  <span className={styles["member-role"]}>{member.role}</span>
                )}
                <strong className={styles["member-name"]}>{member.name}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
