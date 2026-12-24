import { DataTable, Td, Th, Tr } from "@/components/ui/data-table";
import { NameLink } from "@/components/ui/name-link";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { Boxscore } from "@/lib/api/types";
import { type BasketballSide, buildBasketball } from "@/lib/game/basketball";
import styles from "./basketball-stats.module.css";

const TITLE_ID = "stats-title";

function NumberCell({ number }: { number: number | null }) {
  // A shirt number 0 is a number: test for null, never for truthiness.
  return number === null ? <span className="sr-only">מספר לא ידוע</span> : number;
}

function SideTable({ side }: { side: BasketballSide }) {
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
            {side.teamName}
          </Th>
          {side.columns.map((c) => (
            <Th key={c.key} scope="col" numeric>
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
              <Td sticky className={`${styles.number} ${styles["number-cell"]}`}>
                <NumberCell number={row.number} />
              </Td>
            ) : null}
            <Th scope="row" sticky className={nameClass}>
              {row.placeholder ? (
                <ValueOrUnknown value={null} />
              ) : (
                <NameLink href={row.href}>{row.name}</NameLink>
              )}
            </Th>
            {row.cells.map((cell, i) => (
              <Td
                key={side.columns[i]?.key}
                numeric
                className={side.columns[i]?.strong ? styles.points : undefined}
              >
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
            <Td
              key={side.columns[i]?.key}
              numeric
              className={side.columns[i]?.strong ? styles.points : undefined}
            >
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
  return (
    <>
      {side.notPlayed.length > 0 ? (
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
      ) : null}
      <p className={styles.note}>
        מאמן: <ValueOrUnknown value={side.coach} />
      </p>
    </>
  );
}

/** "סטטיסטיקה" of a basketball game: a stats table per team, each under its name. Phones pick
 * the team with the pills; from 48rem both show, one under the other (13 columns need the width).
 * Under the tables: the bench tint and the abbreviations. */
export function BasketballStats({ boxscore }: { boxscore: Boxscore }) {
  const model = buildBasketball(boxscore);
  if (!model) return null;
  const single = model.sides.length === 1;
  const tabs = model.sides.map((side) => ({
    key: side.side,
    label: side.teamName,
    name: side.teamName,
    content: (
      <div className={styles.team}>
        <h3 className={single ? styles["team-title-shown"] : styles["team-title"]}>
          {side.teamName}
        </h3>
        <SideTable side={side} />
        <SideNotes side={side} />
      </div>
    ),
  }));
  return (
    <SectionCard id={TITLE_ID} title="סטטיסטיקה" bare>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="stacked" />
      )}
      {model.hasBench ? (
        <p className={styles.legend}>
          <span className={styles["legend-item"]}>
            <span className={styles.swatch} />
            עלה מהספסל
          </span>
        </p>
      ) : null}
      <p className={styles.legend}>
        {model.columns
          .filter((c) => "value" in c)
          .map((c) => `${c.label} ${c.title}`)
          .join(" · ")}
      </p>
    </SectionCard>
  );
}
