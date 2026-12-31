import { MaybeLink } from "@/components/ui/links/maybe-link";
import { SectionCard } from "@/components/ui/section-card";
import type { MomentStop, MomentsModel } from "@/lib/career/moments";
import styles from "./moments-section.module.css";

export const MOMENTS_HEADING = "moments-heading";

function Stop({ stop }: { stop: MomentStop }) {
  return (
    <li className={styles.stop}>
      <MaybeLink href={stop.href} className={styles.link}>
        <span className={styles.year}>{stop.year}</span>
        <span className={styles.label}>
          {stop.label.map((part, i) =>
            part.kind === "number" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one fixed line
              <bdi key={i} dir="ltr">
                {part.text}
              </bdi>
            ) : (
              part.text
            ),
          )}
        </span>
        <span>
          {stop.score !== null && (
            <>
              <bdi dir="ltr" className={styles.score}>
                {stop.score}
              </bdi>{" "}
            </>
          )}
          {stop.decided !== null && `(${stop.decided}) `}
          {stop.opponent}
        </span>
        <span className={styles.meta}>
          {stop.date} · {stop.competition}
        </span>
        {stop.line !== null && <span className={styles.meta}>{stop.line}</span>}
      </MaybeLink>
    </li>
  );
}

/** "אירועים בולטים" (T92): up to four of his games on a line, by date; each is one link to the
 * game. From 48rem the line lies in quarters, on a phone it stands. */
export function MomentsSection({ model }: { model: MomentsModel }) {
  return (
    <SectionCard id={MOMENTS_HEADING} title={model.title}>
      <div className={styles.card}>
        <ol className={styles.stops}>
          {model.stops.map((stop) => (
            <Stop key={stop.key} stop={stop} />
          ))}
        </ol>
      </div>
      {model.note !== null && <p className={styles.note}>{model.note}</p>}
    </SectionCard>
  );
}
