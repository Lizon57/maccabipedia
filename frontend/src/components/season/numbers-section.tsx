import type { CSSProperties } from "react";
import { EventIcon } from "@/components/ui/event-icons";
import { SectionCard } from "@/components/ui/section-card";
import { KindTabs } from "@/components/ui/tabs/kind-tabs";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { gamesText, NUMBERS_TABS_LABEL, UNKNOWN } from "@/lib/labels";
import type {
  BalanceModel,
  CellModel,
  NumbersKindModel,
  NumbersModel,
  RatioLine,
  RatioModel,
} from "@/lib/season/numbers";
import { NUMBERS_HEADING } from "@/lib/season/section-ids";
import styles from "./numbers-section.module.css";

/** "57 משחקים", the number bold; "משחק אחד" when it is one. */
function GamesCount({ games }: { games: number }) {
  if (games === 1) return <span className={styles["games-count"]}>{gamesText(1)}</span>;
  return (
    <span className={styles["games-count"]}>
      <b>{formatNumber(games)}</b> משחקים
    </span>
  );
}

/** "מאזן": the games count, one bar and under it each result's count with its share. The bar says
 * nothing to a screen reader: every part has its word and number below. */
function Balance({ model }: { model: BalanceModel }) {
  const drawn = model.parts.filter((part) => part.grow > 0);
  return (
    <div className={styles.card}>
      <div className={styles["card-head"]}>
        <h3 className={styles["card-title"]}>{model.title}</h3>
        <GamesCount games={model.games} />
      </div>
      <div className={styles.split} aria-hidden="true">
        <div className={styles.bar}>
          {drawn.map((part) => (
            <span
              key={part.key}
              className={cx(styles.part, styles[`part-${part.key}`])}
              style={{ flexGrow: part.grow }}
            />
          ))}
          {model.unknown > 0 && (
            <span
              className={cx(styles.part, styles["part-unknown"])}
              style={{ flexGrow: model.unknown }}
            />
          )}
        </div>
        {model.half && <span className={styles.middle} />}
      </div>
      <ul className={styles.counts}>
        {model.parts.map((part) => (
          <li key={part.key} className={styles.count}>
            <span className={styles["count-label"]}>
              <span className={cx(styles.swatch, styles[`part-${part.key}`])} aria-hidden="true" />
              {part.label}
            </span>
            <span className={styles["count-line"]}>
              <span className={styles["count-number"]}>{part.count}</span>
              {part.share !== null && (
                <>
                  {" "}
                  <span className={styles["count-share"]}>{part.share}</span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Line({ line, side }: { line: RatioLine; side: "for" | "against" }) {
  return (
    <div className={styles.line}>
      <div className={styles["line-head"]}>
        <span className={styles["line-label"]}>{line.label}</span>
        <span className={styles["line-value"]}>
          {line.value}
          {line.perGame !== null && (
            <>
              {" "}
              <span className={styles["line-sub"]}>{line.perGame}</span>
            </>
          )}
        </span>
      </div>
      <div className={styles.track} aria-hidden="true">
        {line.fill !== null && (
          <div
            className={cx(styles.fill, styles[`fill-${side}`])}
            style={{ inlineSize: `${line.fill}%` }}
          />
        )}
      </div>
    </div>
  );
}

/** A card of two bars on one scale: for (yellow) and against (navy). */
function Ratio({ model }: { model: RatioModel }) {
  const [forLine, againstLine] = model.lines;
  return (
    <div className={styles.card}>
      <h3 className={styles["card-title"]}>{model.title}</h3>
      <Line line={forLine} side="for" />
      <Line line={againstLine} side="against" />
    </div>
  );
}

/** Football's ratio: one bar shared by the goals and the conceded, a mark at its middle, and the
 * words under it as in the balance card. The bar says nothing to a screen reader. */
function Split({ model }: { model: RatioModel }) {
  const parts = model.lines.map((line, index) => ({ ...line, part: index === 0 ? "win" : "loss" }));
  const drawn = parts.filter((line) => line.fill !== null);
  return (
    <div className={styles.card}>
      <h3 className={styles["card-title"]}>{model.title}</h3>
      <div className={styles.split} aria-hidden="true">
        <div className={styles.bar}>
          {drawn.map((line) => (
            <span
              key={line.part}
              className={cx(styles.part, styles[`part-${line.part}`])}
              style={{ flexGrow: line.fill ?? 0 }}
            />
          ))}
          {drawn.length === 0 && (
            <span className={cx(styles.part, styles["part-unknown"])} style={{ flexGrow: 1 }} />
          )}
        </div>
        <span className={styles.middle} />
      </div>
      <ul className={styles.counts}>
        {parts.map((line) => (
          <li key={line.part} className={styles.count}>
            <span className={styles["count-label"]}>
              <span className={cx(styles.swatch, styles[`part-${line.part}`])} aria-hidden="true" />
              {line.label}
            </span>
            <span className={styles["count-line"]}>
              <span className={styles["count-number"]}>{line.value}</span>
              {line.perGame !== null && (
                <>
                  {" "}
                  <span className={styles["count-share"]}>{line.perGame}</span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Cell({ cell }: { cell: CellModel }) {
  return (
    <li className={styles.cell}>
      <span className={styles["cell-label"]}>
        {cell.card !== null && <EventIcon kind={cell.card} />}
        {cell.label}
      </span>
      <span className={styles["cell-value"]}>
        {cell.value === null ? (
          <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">{UNKNOWN}</span>
          </>
        ) : (
          cell.value
        )}
      </span>
      <span className={styles["cell-sub"]}>{cell.sub}</span>
    </li>
  );
}

/** One kind's cards, the box with the rest and the notes. The cards stand side by side from the
 * block's own width (a container query); the box is a row of its cells under them, or on a wide block
 * the last card of their row. */
function Panel({ kind }: { kind: NumbersKindModel }) {
  const cells = kind.cells.length;
  const style = { "--cells": cells, "--cells-narrow": Math.min(cells, 3) } as CSSProperties;
  const box = kind.cells.length > 0 && (
    <ul className={styles.box}>
      {kind.cells.map((cell) => (
        <Cell key={cell.key} cell={cell} />
      ))}
    </ul>
  );
  return (
    <div className={styles.block} style={style}>
      <div className={styles.cards} data-cards={1 + kind.ratios.length + (box ? 1 : 0)}>
        <Balance model={kind.balance} />
        {kind.ratios.map((ratio) =>
          kind.oneBar ? (
            <Split key={ratio.key} model={ratio} />
          ) : (
            <Ratio key={ratio.key} model={ratio} />
          ),
        )}
        {box}
      </div>
      {kind.notes.length > 0 && (
        <div className={styles.notes}>
          {kind.notes.map((note) => (
            <p key={note} className={styles.note}>
              {note}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** "מספרים עונתיים": what kind of season it was, under a folding title bar after the collectibles,
 * in a tab per kind of competition. The block is server drawn; only the tabs and the fold run in the
 * browser. */
export function NumbersSection({ model }: { model: NumbersModel }) {
  const [only] = model.kinds;
  return (
    <SectionCard id={NUMBERS_HEADING} title={model.title} fold={{ count: null }}>
      {!model.tabs && only !== undefined ? (
        <Panel kind={only} />
      ) : (
        <KindTabs
          label={NUMBERS_TABS_LABEL}
          tabs={model.kinds.map((kind) => ({
            kind: kind.kind,
            id: kind.panelId,
            label: kind.label,
            content: <Panel kind={kind} />,
          }))}
        />
      )}
    </SectionCard>
  );
}
