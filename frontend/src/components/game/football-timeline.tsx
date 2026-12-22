import type { CSSProperties } from "react";
import { SectionCard } from "@/components/ui/section-card";
import type { Tick, TimelineLabel, TimelineMark, TimelineModel } from "@/lib/game/timeline";
import { EventIcon } from "./event-icons";
import styles from "./football-timeline.module.css";

type Props = { model: TimelineModel };

const TITLE_ID = "flow-title";

/** Custom properties are not in `CSSProperties`; the number is unitless (the CSS adds px / %). */
const vars = (v: Record<string, string | number>) => v as CSSProperties;

const HANG_CLASS = {
  earlier: styles["hang-earlier"],
  center: styles["hang-center"],
  later: styles["hang-later"],
} as const;

const TICK_ALIGN = {
  start: styles["tick-start"],
  center: styles["tick-center"],
  end: styles["tick-end"],
} as const;

/** A key for every text, also when a text repeats (a player with two goals at `*`). */
export function uniqueKeys(texts: string[]): { key: string; text: string }[] {
  const seen = new Map<string, number>();
  return texts.map((text) => {
    const n = (seen.get(text) ?? 0) + 1;
    seen.set(text, n);
    return { key: `${text}#${n}`, text };
  });
}

function tickClass(tick: Tick): string {
  const phone = tick.kind === "phone" ? styles["tick-phone"] : "";
  return [styles.tick, TICK_ALIGN[tick.align], phone].filter(Boolean).join(" ");
}

function GoalLabel({ label }: { label: TimelineLabel }) {
  return (
    <span
      className={`${styles.anchor} ${styles[label.side === "maccabi" ? "up" : "down"]} ${HANG_CLASS[label.hang]}`}
      style={vars({ "--at": label.at, "--top": label.top, "--stem": label.stemLength })}
    >
      <span className={styles.label}>
        <EventIcon kind="goal" scale={16 / 15} />
        <strong className={styles.name}>
          {label.name}
          {label.suffix ? <span className={styles.suffix}> {label.suffix}</span> : null}
        </strong>
        <span className={styles.minute} dir="ltr">
          {label.minuteText}
        </span>
        {label.chip ? (
          <span className={styles.chip} dir="ltr">
            {label.chip}
          </span>
        ) : null}
      </span>
      <span className={styles.stem} />
    </span>
  );
}

function Mark({ mark }: { mark: TimelineMark }) {
  return (
    <span
      className={styles.mark}
      title={mark.title}
      style={vars({ "--at": mark.at, "--top": mark.top })}
    >
      <span className={styles["mark-icons"]}>
        {mark.icons.map((icon) => (
          <EventIcon key={icon} kind={icon} scale={icon === "sub-swap" ? 1 : 12 / 10} />
        ))}
      </span>
    </span>
  );
}

/** "מהלך המשחק": the bar, its goal labels and marks, then the legend. Server-rendered; the strip
 * is a focusable, named region that scrolls sideways when the bar (820px at least) is wider than
 * the box. The goals are also an ordered list for screen readers. */
export function FootballTimeline({ model }: Props) {
  const wide = vars({ "--overflow": model.overflow, "--height": model.height });
  const region = (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the strip scrolls sideways, so the keyboard must reach it
    <section className={styles.scroll} tabIndex={0} aria-label="ציר הזמן של המשחק, נגלל לצדדים">
      <ol className="sr-only">
        {uniqueKeys(model.goalsText).map(({ key, text }) => (
          <li key={key}>{text}</li>
        ))}
      </ol>
      <div className={styles.strip} aria-hidden="true">
        <div className={styles.plot}>
          <span className={styles.halftime} style={vars({ "--at": model.halftimeAt })} />
          {model.extraTimeAt !== null ? (
            <span className={styles.halftime} style={vars({ "--at": model.extraTimeAt })} />
          ) : null}
          <span
            className={styles.bar}
            style={vars({ "--top": model.barTop, "--end": model.barEnd })}
          >
            {model.segments.map((s) => (
              <span
                key={s.at}
                className={`${styles.segment} ${styles[s.tone]}`}
                style={vars({ "--from": s.at, "--length": s.length })}
              />
            ))}
          </span>
          {model.labels.map((label) => (
            <GoalLabel key={label.key} label={label} />
          ))}
          {model.marks.map((mark) => (
            <Mark key={mark.key} mark={mark} />
          ))}
          {model.ticks.map((tick) => (
            <span
              key={`${tick.kind}-${tick.text}`}
              className={tickClass(tick)}
              style={vars({ "--at": tick.at })}
            >
              <span className={styles["tick-text"]} dir="ltr">
                {tick.text}
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
  return (
    <SectionCard id={TITLE_ID} title="מהלך המשחק">
      <div
        className={
          model.overflow === 0 ? `${styles["timeline-box"]} ${styles.fits}` : styles["timeline-box"]
        }
      >
        <p className={styles.sides}>
          מעל הפס: <strong>{model.maccabiName}</strong> · מתחת:{" "}
          <strong>{model.opponentName}</strong>
        </p>
        <p className={styles.hint}>
          <svg
            width="18"
            height="12"
            viewBox="0 0 18 12"
            aria-hidden="true"
            className={styles["hint-arrow"]}
          >
            <path d="M16 6H2M6 2L2 6l4 4" />
          </svg>
          גללו הצידה לכל המשחק
        </p>
        <div className={styles.frame} style={wide}>
          <div className={styles["names-col"]} aria-hidden="true">
            <p className={styles["team-name"]} style={vars({ "--top": model.maccabiNameTop })}>
              {model.maccabiName}
            </p>
            <p
              className={`${styles["team-name"]} ${styles["team-opponent"]}`}
              style={vars({ "--top": model.opponentNameTop })}
            >
              {model.opponentName}
            </p>
          </div>
          <div className={styles["scroll-box"]}>
            {region}
            <span className={styles.fade} aria-hidden="true" />
          </div>
        </div>
        {model.hasUnknownMinute ? <p className={styles.footnote}>* דקה לא ידועה</p> : null}
        <p className={styles.legend}>
          {model.lead ? (
            <>
              <span className={styles["legend-item"]}>
                <span className={`${styles.swatch} ${styles.lead}`} />
                מכבי ביתרון
              </span>
              <span className={styles["legend-item"]}>
                <span className={`${styles.swatch} ${styles.level}`} />
                שוויון
              </span>
              <span className={styles["legend-item"]}>
                <span className={`${styles.swatch} ${styles.behind}`} />
                היריבה ביתרון
              </span>
            </>
          ) : null}
          <span className={styles["legend-item"]}>
            <EventIcon kind="yellow-card" />
            כרטיס צהוב
          </span>
          {model.legend.red ? (
            <span className={styles["legend-item"]}>
              <EventIcon kind="red-card" />
              כרטיס אדום
            </span>
          ) : null}
          <span className={styles["legend-item"]}>
            <EventIcon kind="sub-swap" />
            חילוף <span className={styles["legend-wide"]}>(פרטים בריחוף ובטבלה)</span>
            <span className={styles["legend-narrow"]}>(פרטים בטבלה)</span>
          </span>
        </p>
      </div>
    </SectionCard>
  );
}
