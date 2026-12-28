import { DataTable, Td, Th, Tr } from "@/components/ui/data-table";
import { type LegendGroup, LegendSwatch } from "@/components/ui/legend";
import { NameLink } from "@/components/ui/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import type { BasketballModel, BasketballSide, StatColumn } from "@/lib/game/basketball";
import { UNKNOWN } from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideCoachPlace, sideRowPlace } from "@/lib/notes/places";
import styles from "./basketball-stats.module.css";
import { TeamHeading, TeamTabLabel } from "./team-heading";

const TITLE_ID = "stats-title";

const BENCH: LegendGroup[] = [
  {
    key: "bench",
    entries: [{ key: "bench", sign: <LegendSwatch kind="bench" />, label: "עלה מהספסל" }],
  },
];

function NumberCell({ number }: { number: number | null }) {
  // A shirt number 0 is a number: test for null, never for truthiness.
  return number === null ? <span className="sr-only">מספר לא ידוע</span> : number;
}

/** The points stay in view beside the name while a phone scrolls the table. */
function stuck(column: StatColumn | undefined) {
  return column?.strong ? { sticky: true, className: styles["points-column"] } : {};
}

function SideTable({ side, at }: { side: BasketballSide; at: NoteNumbers }) {
  const nameClass = side.showNumbers ? styles["name-second"] : styles["name-first"];
  return (
    <DataTable
      caption={`סטטיסטיקה ${side.teamName}`}
      hint="גללו את הטבלה הצידה לכל הנתונים"
      minWidth="820px"
    >
      <thead>
        <tr>
          {side.showNumbers ? (
            <Th scope="col" sticky className={styles.number}>
              מס׳
            </Th>
          ) : null}
          <Th scope="col" sticky className={nameClass}>
            שחקן
          </Th>
          {side.columns.map((c) => (
            <Th key={c.key} scope="col" numeric {...stuck(c)}>
              <abbr title={c.title} className={styles.abbr}>
                {c.label}
              </abbr>
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {side.rows.map((row) => (
          <Tr key={row.line} tint={row.substitute}>
            {side.showNumbers ? (
              <Td sticky className={cx(styles.number, styles["number-cell"])}>
                <NumberCell number={row.number} />
              </Td>
            ) : null}
            <Th scope="row" sticky className={nameClass}>
              {/* The name twice: the hidden one (CSS) keeps the column as wide as the longest name. */}
              <span className={styles["name-box"]} data-name={row.placeholder ? UNKNOWN : row.name}>
                <span className={styles["name-text"]}>
                  {row.placeholder ? (
                    <ValueOrUnknown value={null} />
                  ) : (
                    <NameLink href={row.href} cover>
                      {row.name}
                    </NameLink>
                  )}
                  <NoteRef number={at[sideRowPlace(side.side, row.line)]} />
                </span>
              </span>
            </Th>
            {row.cells.map((cell, i) => (
              <Td key={side.columns[i]?.key} numeric {...stuck(side.columns[i])}>
                <span dir="ltr">{cell.text}</span>
              </Td>
            ))}
          </Tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          {side.showNumbers ? <Td sticky className={styles.number} /> : null}
          <Th scope="row" sticky className={nameClass}>
            סה״כ
          </Th>
          {side.totals.map((cell, i) => (
            <Td key={side.columns[i]?.key} numeric {...stuck(side.columns[i])}>
              <span dir="ltr">{cell.text}</span>
              {cell.percentText ? (
                <span className={styles.percent} dir="ltr">
                  {cell.percentText}
                </span>
              ) : null}
            </Td>
          ))}
        </tr>
      </tfoot>
    </DataTable>
  );
}

function SideNotes({ side }: { side: BasketballSide }) {
  if (side.notPlayed.length === 0) return null;
  return (
    <p className={styles.note}>
      לא שיחקו:{" "}
      {side.notPlayed.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same name can repeat; the list never reorders
        <span key={i}>
          {i > 0 ? ", " : null}
          {p.placeholder ? (
            <ValueOrUnknown value={null} />
          ) : (
            <NameLink href={p.href}>{p.name}</NameLink>
          )}
        </span>
      ))}
    </p>
  );
}

/** "סטטיסטיקה" of a basketball game: a stats table per team, each under its name. Phones pick
 * the team with the pills; from 48rem both show, one under the other (13 columns need the width).
 * The title opens the legend: the bench tint. The short column names are `abbr`s with their full words. */
export function BasketballStats({ model, at = {} }: { model: BasketballModel; at?: NoteNumbers }) {
  const single = model.sides.length === 1;
  const tabs = model.sides.map((side) => ({
    key: side.side,
    label: <TeamTabLabel name={side.teamName} />,
    name: side.teamName,
    content: (
      <div className={cx(styles.team, side.showNumbers && styles.numbered)}>
        <TeamHeading
          name={side.teamName}
          coach={side.coach}
          single={single}
          note={at[sideCoachPlace(side.side)]}
        />
        <SideTable side={side} at={at} />
        <SideNotes side={side} />
      </div>
    ),
  }));
  return (
    <SectionCard id={TITLE_ID} title="סטטיסטיקה" legend={model.hasBench ? BENCH : undefined}>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="stacked" />
      )}
    </SectionCard>
  );
}
