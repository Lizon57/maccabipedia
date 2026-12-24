import type { CSSProperties } from "react";
import { SectionCard } from "@/components/ui/section-card";
import type { Boxscore } from "@/lib/api/types";
import { buildPeriods, type PeriodCard, type PeriodSport } from "@/lib/game/periods";
import { LeadChip } from "./lead-chip";
import styles from "./period-strip.module.css";

const TITLE_ID = "flow-title";

/** Cards per row on a wide screen: four quarters, five sets. */
const COLUMNS = { basketball: 4, volleyball: 5 } as const;

function shareStyle(share: number): CSSProperties {
  return { "--share": `${share}%` } as CSSProperties;
}

function Bar({
  share,
  value,
  team,
  name,
}: {
  name: string | null;
  share: number;
  value: number;
  team: "maccabi" | "opponent";
}) {
  return (
    <div className={styles["bar-row"]}>
      {name === null ? null : <span className={styles["bar-name"]}>{name}</span>}
      <span className={styles.track}>
        <span className={`${styles.fill} ${styles[team]}`} style={shareStyle(share)} />
      </span>
      <strong className={styles["bar-value"]}>{value}</strong>
    </div>
  );
}

function Card({
  card,
  names,
}: {
  card: PeriodCard;
  names: { maccabi: string; opponent: string } | null;
}) {
  return (
    <li className={card.won ? `${styles.card} ${styles.won}` : styles.card}>
      <p className={styles.label}>{card.label}</p>
      {/* A quarter's score is the numbers beside its bars, which are hidden from screen readers. */}
      <p className={names === null ? styles.score : "sr-only"} dir="ltr">
        {card.scoreText}
      </p>
      <div className={styles.bars} aria-hidden="true">
        <Bar
          share={card.maccabiShare}
          value={card.maccabi}
          team="maccabi"
          name={names?.maccabi ?? null}
        />
        <Bar
          share={card.opponentShare}
          value={card.opponent}
          team="opponent"
          name={names?.opponent ?? null}
        />
      </div>
      <p className={styles.foot}>
        <span className={styles.after}>{card.afterLabel}</span>
        <LeadChip lead={card.lead} />
      </p>
    </li>
  );
}

/** "מהלך המשחק" for basketball (quarters, overtimes or two halves) and volleyball (sets): one
 * card per period: a set's score, bars scaled to the highest period and the running score.
 * Below 48rem basketball shows two cards in a row and volleyball becomes one row per set (same
 * markup, CSS only). The bars say nothing the numbers do not, so they are `aria-hidden`. */
export function PeriodStrip({ boxscore, sport }: { boxscore: Boxscore; sport: PeriodSport }) {
  const [maccabi, opponent] = boxscore.sides;
  const model = buildPeriods(boxscore, sport, {
    maccabi: maccabi?.team_name ?? "",
    opponent: opponent?.team_name ?? "",
  });
  if (!model) return null;
  const style = {
    "--columns": Math.min(model.cards.length, COLUMNS[model.sport]),
  } as CSSProperties;
  const strip = model.sport === "volleyball" ? styles["strip-sets"] : styles["strip-quarters"];
  return (
    <SectionCard id={TITLE_ID} title="מהלך המשחק">
      <div className={strip}>
        {model.sport === "volleyball" ? (
          <p className={styles["row-head"]} aria-hidden="true">
            <span>מערכה</span>
            <span className={styles["row-head-score"]}>תוצאה</span>
            <span />
            <span className={styles["row-head-sets"]}>במערכות</span>
          </p>
        ) : null}
        <ol className={styles.cards} style={style} aria-label={model.listLabel}>
          {model.cards.map((card) => (
            <Card
              key={card.key}
              card={card}
              names={
                model.sport === "basketball"
                  ? { maccabi: model.maccabiName, opponent: model.opponentName }
                  : null
              }
            />
          ))}
        </ol>
        <p className={styles.legend}>
          <span className={styles["legend-item"]}>
            <span className={`${styles.swatch} ${styles.maccabi}`} />
            {model.maccabiName}
          </span>
          <span className={styles["legend-item"]}>
            <span className={`${styles.swatch} ${styles.opponent}`} />
            {model.opponentName}
          </span>
        </p>
      </div>
    </SectionCard>
  );
}
