import { EventIcon } from "@/components/ui/event-icons";
import type { TeamSide } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import type { EventCard } from "@/lib/game/timeline-layout";
import styles from "./timeline-card.module.css";

/** What happened in an event of the timeline, in a small card (`timeline-event` opens it):
 * the minute, the score after a goal, and a row per player with the full name. It opens toward the
 * bar, but the strip is short on one side of it at times, so `timeline-event` may open it on the
 * other. Screen readers have the same words as the event button's name. */
export function TimelineCard({ card, side }: { card: EventCard; side: TeamSide }) {
  return (
    <span className={cx(styles.card, styles[side])} data-event-card="" aria-hidden="true">
      <span className={styles.head}>
        {card.minuteText === "*" ? "דקה לא ידועה" : <span dir="ltr">{card.minuteText}</span>}
        {card.score !== null ? (
          <span className={styles.score} dir="ltr">
            {card.score}
          </span>
        ) : null}
      </span>
      {card.rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two rows can read the same; the list never reorders
        <span key={i} className={styles.row}>
          <span className={styles.icon}>
            <EventIcon kind={row.icon} />
          </span>
          <span>
            <strong>{row.text}</strong>
            {row.note ? <span className={styles.note}> {row.note}</span> : null}
          </span>
        </span>
      ))}
    </span>
  );
}
