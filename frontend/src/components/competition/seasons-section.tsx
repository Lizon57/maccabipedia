"use client";

import type { CSSProperties, ReactNode } from "react";
import { Cup, CupDefs } from "@/components/ui/cup";
import { focusSectionBar } from "@/components/ui/games-list/games-list";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { NameLink } from "@/components/ui/links/name-link";
import { useFullList } from "@/components/ui/lists/full-list";
import { ShowAll } from "@/components/ui/lists/show-all";
import { useDrawnRows } from "@/components/ui/lists/use-drawn-rows";
import { useShowAll } from "@/components/ui/lists/use-show-all";
import { SectionCard } from "@/components/ui/section-card";
import { DataTable, Td, Th, Tr } from "@/components/ui/table/data-table";
import { ToggleRow } from "@/components/ui/toggle-row";
import {
  type SeasonRow,
  type SeasonsModel,
  shownSeasons,
  type TitleGameModel,
} from "@/lib/competition/model";
import { COMPETITION_IDS } from "@/lib/competition/section-ids";
import {
  ALL_SEASONS_LABEL,
  BY_PENALTIES,
  SEASON_COLUMNS,
  SEASONS_GROUP_LABEL,
  SEASONS_TITLE,
  VERSUS,
  wonSeasonsLabel,
} from "@/lib/competition/words";
import { FIRST_GAMES } from "@/lib/games-list/rows";
import { BALANCE_COLUMNS, UNKNOWN } from "@/lib/labels";
import styles from "./seasons-section.module.css";

const ID = COMPETITION_IDS.seasons;

/** The page has every row, so nothing is ever asked for. */
const nothingMore = async () => null;

/** A dash for what is not known. */
function Known({ value }: { value: string | null }) {
  if (value !== null) return value;
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className="sr-only">{UNKNOWN}</span>
    </>
  );
}

function TitleGame({ game }: { game: TitleGameModel }) {
  return (
    <>
      <span className={styles["game-link"]}>
        <NameLink href={game.href}>
          <bdi dir="ltr">{game.score}</bdi> {VERSUS} <bdi>{game.opponent}</bdi>
        </NameLink>
      </span>
      {game.penalties && ` ${BY_PENALTIES}`}
    </>
  );
}

function Row({ row, model }: { row: SeasonRow; model: SeasonsModel }) {
  return (
    <Tr className={row.won ? styles.won : undefined}>
      <Th scope="row" className={styles.season}>
        <NameLink href={row.href} cover>
          {row.season}
        </NameLink>
      </Th>
      <Td>
        {row.name !== null && <span className={styles.name}>{row.name}</span>}
        {row.results.map((result) => (
          <span key={result.key} className={styles.result}>
            {result.won && <Cup kind={model.cup} className={styles.cup} />}
            {result.text === null ? (
              <Known value={null} />
            ) : (
              <bdi className={result.won ? styles["won-text"] : undefined}>{result.text}</bdi>
            )}
          </span>
        ))}
        {row.titleGame !== null && (
          <span className={styles.under}>
            <TitleGame game={row.titleGame} />
          </span>
        )}
      </Td>
      {model.hasTitleGame && (
        <Td className={styles.beside}>
          {row.titleGame !== null && <TitleGame game={row.titleGame} />}
        </Td>
      )}
      <Td numeric className={styles.games}>
        <Known value={row.games} />
      </Td>
      <Td numeric>
        <Known value={row.wins} />
      </Td>
      {model.hasDraw && (
        <Td numeric>
          <Known value={row.draws} />
        </Td>
      )}
      <Td numeric>
        <Known value={row.losses} />
      </Td>
    </Tr>
  );
}

function Head({
  words: [short, full],
  className,
}: {
  words: readonly [string, string];
  className?: string;
}): ReactNode {
  return (
    <Th scope="col" numeric title={full} className={className}>
      {short}
    </Th>
  );
}

/** "עונה אחר עונה" (T134): a row a season, newest first, with what was reached, the game that won
 * the title and the record. Ten rows, then "הצג הכל", one way (D207). A competition of three wins
 * or more has a switch to the won seasons only. */
export function SeasonsSection({ model }: { model: SeasonsModel }) {
  const [wonOnly, setWonOnly] = useVisitState<boolean>("competition-seasons-won", false);
  const list = useFullList(ID, null, nothingMore);
  const matching = shownSeasons(model.rows, wonOnly);
  const shown = list.open ? matching : matching.slice(0, FIRST_GAMES);
  const long = model.rows.length > FIRST_GAMES;
  const { block, height, showAll } = useShowAll(ID, list, () => focusSectionBar(ID));
  const { drawn, onNearEnd } = useDrawnRows(ID, shown, String(wonOnly));
  const kinds = model.rows.some((row) => row.won) ? [model.cup] : [];
  return (
    <SectionCard
      id={ID}
      title={
        <span>
          {SEASONS_TITLE} <span className={styles.count}>{model.count}</span>
        </span>
      }
    >
      {model.switchWins !== null && (
        <ToggleRow
          ground="light"
          label={SEASONS_GROUP_LABEL}
          items={[
            { key: "all", label: ALL_SEASONS_LABEL },
            { key: "won", label: wonSeasonsLabel(model.switchWins) },
          ]}
          chosen={wonOnly ? "won" : "all"}
          onChoose={(key) => setWonOnly(key === "won")}
        />
      )}
      {kinds.length > 0 && <CupDefs kinds={kinds} />}
      <div
        ref={block}
        className={styles.block}
        style={
          list.open && height !== null
            ? ({ "--tall-max": `${height}px` } as CSSProperties)
            : undefined
        }
      >
        <DataTable
          caption={SEASONS_TITLE}
          tall={list.open}
          scrollKey={list.boxKey}
          resetKey={String(wonOnly)}
          onNearEnd={onNearEnd}
        >
          <thead>
            <tr>
              <Th scope="col" className={styles.season}>
                {SEASON_COLUMNS.season}
              </Th>
              <Th scope="col">{SEASON_COLUMNS.result}</Th>
              {model.hasTitleGame && (
                <Th scope="col" className={styles.beside}>
                  {SEASON_COLUMNS.titleGame}
                </Th>
              )}
              <Head words={BALANCE_COLUMNS.games} className={styles.games} />
              <Head words={BALANCE_COLUMNS.wins} />
              {model.hasDraw && <Head words={BALANCE_COLUMNS.draws} />}
              <Head words={BALANCE_COLUMNS.losses} />
            </tr>
          </thead>
          <tbody>
            {drawn.map((row) => (
              <Row key={row.key} row={row} model={model} />
            ))}
          </tbody>
        </DataTable>
        {long && !list.open && matching.length > FIRST_GAMES && (
          <div className={styles.foot}>
            <ShowAll open={false} onToggle={showAll} name={SEASONS_TITLE} />
          </div>
        )}
      </div>
    </SectionCard>
  );
}
