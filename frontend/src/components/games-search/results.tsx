import { MaybeLink } from "@/components/ui/links/maybe-link";
import { ResultBar, type ResultKind, ResultSwatch } from "@/components/ui/result-bar";
import { cx } from "@/lib/cx";
import type { FactModel, RecordModel } from "@/lib/games-search/model";
import { RECORD_LABEL } from "@/lib/games-search/words";
import { RESULT_LABEL } from "@/lib/labels";
import styles from "./games-search-view.module.css";

const PLURAL: Record<ResultKind, string> = {
  win: "ניצחונות",
  draw: RESULT_LABEL.draw,
  loss: "הפסדים",
};

function Figure({ value, label, kind }: { value: string; label: string; kind?: ResultKind }) {
  return (
    <div className={styles.figure}>
      <dt>
        {kind !== undefined && <ResultSwatch kind={kind} />}
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

/** The record of the games found. */
export function FoundRecord({ record }: { record: RecordModel }) {
  const { bar } = record;
  const parts = (
    [
      ["win", bar.wins],
      ["draw", bar.draws],
      ["loss", bar.losses],
    ] as const
  )
    .filter(([, grow]) => grow > 0)
    .map(([key, grow]) => ({ key, grow }));
  return (
    <section className={styles.record} aria-label={RECORD_LABEL}>
      <dl className={styles.figures}>
        <div className={cx(styles.figure, styles.games)}>
          <dt>{record.games.label}</dt>
          <dd>{record.games.value}</dd>
        </div>
        <Figure value={record.wins} label={PLURAL.win} kind="win" />
        {record.draws !== null && <Figure value={record.draws} label={PLURAL.draw} kind="draw" />}
        <Figure value={record.losses} label={PLURAL.loss} kind="loss" />
        <div className={cx(styles.figure, styles.wide)}>
          <dt>{record.percentLabel}</dt>
          <dd>{record.percent}</dd>
        </div>
        <div className={cx(styles.figure, styles.wide)}>
          <dt>{record.scoredLabel}</dt>
          <dd>
            <bdi dir="ltr">{record.scored}</bdi>
          </dd>
        </div>
      </dl>
      <ResultBar parts={parts} unknown={bar.unknown} />
    </section>
  );
}

/** The first, the last and the biggest win of the games found. */
export function Facts({ facts }: { facts: readonly FactModel[] }) {
  if (facts.length === 0) return null;
  return (
    <ul className={styles.facts}>
      {facts.map((fact) => (
        <li key={fact.key}>
          <MaybeLink href={fact.href} className={styles.fact}>
            <b className={cx(styles.chip, styles[fact.tone])} dir="ltr">
              {fact.score}
            </b>
            <span className={styles["fact-words"]}>
              <b>{fact.label}</b>
              <span>{fact.detail}</span>
            </span>
          </MaybeLink>
        </li>
      ))}
    </ul>
  );
}
