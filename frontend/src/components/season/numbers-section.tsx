import type { CSSProperties } from "react";
import { EventIcon } from "@/components/ui/event-icons";
import { KindTabs } from "@/components/ui/kind-tabs";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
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
      <div className={styles.bar} aria-hidden="true">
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
 * block's own width (a container query), the box is a row of its cells. */
function Panel({ kind }: { kind: NumbersKindModel }) {
  const cells = kind.cells.length;
  const style = { "--cells": cells, "--cells-narrow": Math.min(cells, 3) } as CSSProperties;
  return (
    <div className={styles.block} style={style}>
      <div className={styles.cards} data-cards={1 + kind.ratios.length}>
        <Balance model={kind.balance} />
        {kind.ratios.map((ratio) => (
          <Ratio key={ratio.key} model={ratio} />
        ))}
      </div>
      {kind.cells.length > 0 && (
        <ul className={styles.box}>
          {kind.cells.map((cell) => (
            <Cell key={cell.key} cell={cell} />
          ))}
        </ul>
      )}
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
    <PageColumn className={styles.root}>
      <SectionCard id={NUMBERS_HEADING} title={model.title} bar fold={{ count: null }}>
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
    </PageColumn>
  );
}
