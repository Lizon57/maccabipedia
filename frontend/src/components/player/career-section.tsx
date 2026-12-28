import type { ReactNode } from "react";
import { DataTable, Td, Th, Tr } from "@/components/ui/data-table";
import { KindIcon } from "@/components/ui/kind-icon";
import { iconLegend } from "@/components/ui/legend";
import { MaybeLink } from "@/components/ui/maybe-link";
import { NameLink } from "@/components/ui/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { PlayerIcon } from "@/components/ui/player-icons";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import {
  CAREER_TITLE,
  CAREER_VIEW_LABEL,
  CAREER_VIEWS_LABEL,
  SCROLL_HINT,
  seasonOpenerName,
  TOTAL_ROW_LABEL,
} from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import type { Cell, ColumnDef } from "@/lib/player/columns";
import type {
  PeriodRow,
  PlayerModel,
  SeasonGroup as SeasonGroupModel,
  SubRow,
} from "@/lib/player/model";
import styles from "./career-table.module.css";
import { CellText } from "./cell-text";
import { SeasonGroup } from "./season-group";
import { TitlesCard } from "./titles-card";
import { TrophyMarks } from "./trophy-marks";

export const CAREER_HEADING = "career-heading";

const VIEW_IDS = { season: "career-season", kind: "career-kind", opponent: "career-opponent" };

/** The number cells of a row, the main one bold. */
function Cells({ columns, cells }: { columns: readonly ColumnDef[]; cells: Cell[] }) {
  return (
    <>
      {columns.map((column, i) => (
        <Td key={column.key} numeric className={column.strong ? styles.strong : undefined}>
          {cells[i] === undefined ? null : <CellText cell={cells[i]} />}
        </Td>
      ))}
    </>
  );
}

function Head({ columns, first }: { columns: readonly ColumnDef[]; first: string }) {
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

function Foot({ columns, cells }: { columns: readonly ColumnDef[]; cells: Cell[] }) {
  return (
    <tfoot>
      <tr>
        <Th scope="row" sticky>
          {TOTAL_ROW_LABEL}
        </Th>
        <Cells columns={columns} cells={cells} />
      </tr>
    </tfoot>
  );
}

function SubRows({ columns, rows }: { columns: readonly ColumnDef[]; rows: SubRow[] }) {
  return rows.map((row) => (
    <Tr key={row.key} tint className={styles.sub}>
      <Th scope="row" sticky>
        <span className={styles["sub-label"]}>{row.label}</span>
      </Th>
      <Cells columns={columns} cells={row.cells} />
    </Tr>
  ));
}

function PeriodRowView({ columns, item }: { columns: readonly ColumnDef[]; item: PeriodRow }) {
  return (
    <tbody>
      <tr className={styles["period-row"]}>
        <Th scope="row" sticky>
          <span className={styles.period}>
            <b>{item.label}</b>
            <small>{item.yearsLtr ? <bdi dir="ltr">{item.years}</bdi> : item.years}</small>
          </span>
        </Th>
        <Cells columns={columns} cells={item.cells} />
      </tr>
    </tbody>
  );
}

function SeasonGroupView({
  columns,
  item,
  note,
}: {
  columns: readonly ColumnDef[];
  item: SeasonGroupModel;
  note: number | undefined;
}) {
  return (
    <SeasonGroup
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
      cells={<Cells columns={columns} cells={item.cells} />}
    >
      <SubRows columns={columns} rows={item.rows} />
    </SeasonGroup>
  );
}

function ViewTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles["view-title"]}>{children}</h3>;
}

/** "קריירה במכבי": a blue bar, three views of one table (by season, competition, opponent) and, in
 * the wide layouts, the titles card beside or above it. */
export function CareerSection({ model, at }: { model: PlayerModel; at: NoteNumbers }) {
  const { columns } = model;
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
        {model.seasonItems.map((item) =>
          item.type === "period" ? (
            <PeriodRowView key={item.key} columns={columns} item={item} />
          ) : (
            <SeasonGroupView key={item.key} columns={columns} item={item} note={at[item.key]} />
          ),
        )}
        <Foot columns={columns} cells={model.total} />
      </DataTable>
    </>
  );
  const kind = (
    <>
      <ViewTitle>{CAREER_VIEW_LABEL.kind}</ViewTitle>
      <DataTable caption={CAREER_VIEW_LABEL.kind} hint={SCROLL_HINT} tall scrollKey={VIEW_IDS.kind}>
        <Head columns={columns} first={model.firstColumn.kind} />
        {model.kinds.map((row) => (
          <tbody key={row.key}>
            <tr>
              <Th scope="row" sticky>
                <span className={styles.kind}>
                  <KindIcon kind={row.kind} />
                  {row.label}
                </span>
              </Th>
              <Cells columns={columns} cells={row.cells} />
            </tr>
            <SubRows columns={columns} rows={row.rows} />
          </tbody>
        ))}
        <Foot columns={columns} cells={model.total} />
      </DataTable>
    </>
  );
  const opponent = (
    <>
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
              <Cells columns={columns} cells={row.cells} />
            </tr>
          ))}
        </tbody>
      </DataTable>
      {model.opponentsNote === null ? null : <p className={styles.note}>{model.opponentsNote}</p>}
    </>
  );
  return (
    <SectionCard id={CAREER_HEADING} title={CAREER_TITLE} legend={iconLegend(model.legend)}>
      <div className={styles.career}>
        <div
          className={model.titles === null ? styles.grid : `${styles.grid} ${styles["with-side"]}`}
        >
          <div className={styles.main}>
            <div className={styles.views}>
              <Tabs
                label={CAREER_VIEWS_LABEL}
                look="pills"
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
