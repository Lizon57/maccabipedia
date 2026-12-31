import type { ReactNode } from "react";
import { KindIcon } from "@/components/ui/kind-icon";
import { iconLegend } from "@/components/ui/legend";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { NameLink } from "@/components/ui/links/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { PlayerIcon } from "@/components/ui/player-icons";
import { SectionCard } from "@/components/ui/section-card";
import { DataTable, Th } from "@/components/ui/table/data-table";
import { Tabs } from "@/components/ui/tabs/tabs";
import type { ColumnHead } from "@/lib/career/columns";
import type { CareerModel, PeriodRow, SeasonGroup } from "@/lib/career/model";
import { type PackedCells, packCells, packRows } from "@/lib/career/packed-rows";
import { cx } from "@/lib/cx";
import {
  CAREER_TITLE,
  CAREER_VIEW_LABEL,
  CAREER_VIEWS_LABEL,
  kindOpenerName,
  periodOpenerName,
  SCROLL_HINT,
  seasonOpenerName,
  TOTAL_ROW_LABEL,
} from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { Cells, SubRows } from "./career-rows";
import styles from "./career-table.module.css";
import { PeriodGroup, RowGroup } from "./row-group";
import { TitlesCard } from "./titles-card";
import { TrophyMarks } from "./trophy-marks";

export const CAREER_HEADING = "career-heading";

const VIEW_IDS = { season: "career-season", kind: "career-kind", opponent: "career-opponent" };

function Head({ columns, first }: { columns: readonly ColumnHead[]; first: string }) {
  return (
    <thead>
      <tr>
        <Th scope="col" sticky>
          {first}
        </Th>
        {columns.map((column) => (
          <Th key={column.key} scope="col" numeric>
            <abbr className={styles.abbr} title={column.full}>
              {column.head}
            </abbr>
          </Th>
        ))}
      </tr>
    </thead>
  );
}

function Foot({ cells, strong }: { cells: PackedCells; strong: number }) {
  return (
    <tfoot>
      <tr>
        <Th scope="row" sticky>
          {TOTAL_ROW_LABEL}
        </Th>
        <Cells cells={cells} strong={strong} />
      </tr>
    </tfoot>
  );
}

function PeriodHead({ item }: { item: PeriodRow }) {
  return (
    <span className={styles.period}>
      <b>{item.label}</b>
      <small>{item.yearsLtr ? <bdi dir="ltr">{item.years}</bdi> : item.years}</small>
    </span>
  );
}

function SeasonGroupView({
  strong,
  item,
  note,
}: {
  strong: number;
  item: SeasonGroup;
  note: number | undefined;
}) {
  return (
    <RowGroup
      id={item.key}
      defaultOpen={item.open}
      openerName={seasonOpenerName(item.label)}
      head={
        <>
          <span>
            <MaybeLink href={item.href} className={styles.link}>
              {item.label}
            </MaybeLink>
            <NoteRef number={note} />
          </span>
          {item.captain ? (
            <span className={styles.captain}>
              <PlayerIcon kind="captain" />
            </span>
          ) : null}
          <TrophyMarks count={item.titles} id={item.key} />
        </>
      }
      cells={<Cells cells={packCells(item.cells)} strong={strong} />}
    >
      <SubRows rows={packRows(item.rows)} strong={strong} />
    </RowGroup>
  );
}

function ViewTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles["view-title"]}>{children}</h3>;
}

/** "קריירה במכבי": a blue bar, three views of one table (by season, competition, opponent) and, in
 * the wide layouts, the titles card beside or above it. */
export function CareerSection({ model, at }: { model: CareerModel; at: NoteNumbers }) {
  const { columns } = model;
  const strong = columns.findIndex((column) => column.strong);
  const season = (
    <>
      <ViewTitle>{CAREER_VIEW_LABEL.season}</ViewTitle>
      <DataTable
        caption={CAREER_VIEW_LABEL.season}
        hint={SCROLL_HINT}
        tall
        scrollKey={VIEW_IDS.season}
      >
        <Head columns={columns} first={model.firstColumn.season} />
        {model.periodSeasons.map(({ period, seasons }) => {
          const rows = seasons.map((item) => (
            <SeasonGroupView key={item.key} strong={strong} item={item} note={at[item.key]} />
          ));
          return period === null ? (
            rows
          ) : (
            <PeriodGroup
              key={period.key}
              id={period.key}
              defaultOpen
              openerName={periodOpenerName(period.label)}
              head={<PeriodHead item={period} />}
              cells={<Cells cells={packCells(period.cells)} strong={strong} />}
            >
              {rows}
            </PeriodGroup>
          );
        })}
        <Foot cells={packCells(model.total)} strong={strong} />
      </DataTable>
    </>
  );
  const kind = (
    <>
      <ViewTitle>{CAREER_VIEW_LABEL.kind}</ViewTitle>
      <DataTable caption={CAREER_VIEW_LABEL.kind} hint={SCROLL_HINT} tall scrollKey={VIEW_IDS.kind}>
        <Head columns={columns} first={model.firstColumn.kind} />
        {model.kinds.map((row) => (
          <RowGroup
            key={row.key}
            id={row.key}
            defaultOpen={false}
            openerName={kindOpenerName(row.label)}
            head={
              <span className={styles.kind}>
                <KindIcon kind={row.kind} />
                {row.label}
              </span>
            }
            cells={<Cells cells={packCells(row.cells)} strong={strong} />}
          >
            <SubRows rows={packRows(row.rows)} strong={strong} />
          </RowGroup>
        ))}
        <Foot cells={packCells(model.total)} strong={strong} />
      </DataTable>
    </>
  );
  const opponent = (
    <div className={styles.opponents}>
      <ViewTitle>{CAREER_VIEW_LABEL.opponent}</ViewTitle>
      <DataTable
        caption={CAREER_VIEW_LABEL.opponent}
        hint={SCROLL_HINT}
        tall
        scrollKey={VIEW_IDS.opponent}
      >
        <Head columns={columns} first={model.firstColumn.opponent} />
        <tbody>
          {model.opponents.map((row) => (
            <tr key={row.key}>
              <Th scope="row" sticky>
                <span className={styles["opponent-name"]}>
                  <NameLink href={row.href}>{row.label}</NameLink>
                </span>
              </Th>
              <Cells cells={packCells(row.cells)} strong={strong} />
            </tr>
          ))}
        </tbody>
      </DataTable>
      {model.opponentsNote === null ? null : <p className={styles.note}>{model.opponentsNote}</p>}
    </div>
  );
  return (
    <SectionCard id={CAREER_HEADING} title={CAREER_TITLE} legend={iconLegend(model.legend)}>
      <div className={cx(styles.career, model.dense && styles.dense)}>
        <div className={cx(styles.grid, model.titles !== null && styles["with-side"])}>
          <div className={styles.main}>
            <div className={styles.views}>
              <Tabs
                label={CAREER_VIEWS_LABEL}
                tabs={[
                  {
                    key: "season",
                    id: VIEW_IDS.season,
                    label: CAREER_VIEW_LABEL.season,
                    name: CAREER_VIEW_LABEL.season,
                    content: season,
                  },
                  {
                    key: "kind",
                    id: VIEW_IDS.kind,
                    label: CAREER_VIEW_LABEL.kind,
                    name: CAREER_VIEW_LABEL.kind,
                    content: kind,
                  },
                  {
                    key: "opponent",
                    id: VIEW_IDS.opponent,
                    label: CAREER_VIEW_LABEL.opponent,
                    name: CAREER_VIEW_LABEL.opponent,
                    content: opponent,
                  },
                ]}
              />
            </div>
            {model.notes.map((note) => (
              <p key={note} className={styles.note}>
                {note}
              </p>
            ))}
          </div>
          {model.titles === null ? null : (
            <aside className={styles.side}>
              <TitlesCard titles={model.titles} level={3} />
            </aside>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
