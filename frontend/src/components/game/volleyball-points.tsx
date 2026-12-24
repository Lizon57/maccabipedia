import type { CSSProperties } from "react";
import { DataTable, Td, Th } from "@/components/ui/data-table";
import { NameLink } from "@/components/ui/name-link";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { Boxscore } from "@/lib/api/types";
import { buildVolleyball, type VolleyballSide } from "@/lib/game/volleyball";
import styles from "./volleyball-points.module.css";

const TITLE_ID = "players-title";

function Name({
  name,
  placeholder,
  href,
}: {
  name: string;
  placeholder: boolean;
  href: string | null;
}) {
  return placeholder ? <ValueOrUnknown value={null} /> : <NameLink href={href}>{name}</NameLink>;
}

function Points({
  points,
  share,
  muted,
  team,
}: {
  points: number | null;
  share: number;
  muted: boolean;
  team: "maccabi" | "opponent";
}) {
  if (points === null) return null;
  const style = { "--share": `${share}%` } as CSSProperties;
  return (
    <span className={styles["points-cell"]}>
      <span className={muted ? `${styles.value} ${styles.zero}` : styles.value}>{points}</span>
      <span className={styles.room} aria-hidden="true">
        {share > 0 ? <span className={`${styles.bar} ${styles[team]}`} style={style} /> : null}
      </span>
    </span>
  );
}

function SideTable({ side }: { side: VolleyballSide }) {
  const footer = side.footer;
  const lead = side.showNumbers ? <Td /> : null;
  return (
    <DataTable caption={`שחקני ${side.teamName}`}>
      <thead>
        <tr>
          {side.showNumbers ? (
            <Th scope="col" className={styles["col-number"]}>
              מס׳
            </Th>
          ) : null}
          <Th scope="col" className={styles["col-name"]}>
            שחקן
          </Th>
          {side.hasPoints ? (
            <Th scope="col" className={styles["col-points"]}>
              נקודות
            </Th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {side.rows.map((row) => (
          <tr key={row.line}>
            {side.showNumbers ? (
              <Td className={styles.number}>
                {/* A shirt number 0 is a number: test for null, never for truthiness. */}
                {row.number === null ? <span className="sr-only">מספר לא ידוע</span> : row.number}
              </Td>
            ) : null}
            <Th scope="row">
              <Name name={row.name} placeholder={row.placeholder} href={row.href} />
            </Th>
            {side.hasPoints ? (
              <Td>
                <Points points={row.points} share={row.share} muted={row.muted} team={side.side} />
              </Td>
            ) : null}
          </tr>
        ))}
      </tbody>
      {footer ? (
        <tfoot>
          <tr>
            {lead}
            <Th scope="row">נקודות שחקנים</Th>
            <Td>
              <span className={styles.sum}>{footer.playerPoints}</span>
            </Td>
          </tr>
          {footer.opponentErrors !== null ? (
            <tr className={styles.errors}>
              {lead}
              <Th scope="row">מטעויות היריבה</Th>
              <Td>
                <span className={styles.sum}>{footer.opponentErrors}</span>
              </Td>
            </tr>
          ) : null}
          {footer.totalPoints !== null ? (
            <tr>
              {lead}
              <Th scope="row">סה״כ נקודות</Th>
              <Td>
                <span className={styles.sum}>{footer.totalPoints}</span>
              </Td>
            </tr>
          ) : null}
        </tfoot>
      ) : null}
    </DataTable>
  );
}

function SideNotes({ side }: { side: VolleyballSide }) {
  return (
    <>
      {side.notPlayed.length > 0 ? (
        <p className={styles.note}>
          לא שיחקו:{" "}
          {side.notPlayed.map((p, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the same name can repeat; the list never reorders
            <span key={i}>
              {i > 0 ? ", " : null}
              <Name name={p.name} placeholder={p.placeholder} href={p.href} />
              {p.number === null ? null : ` (${p.number})`}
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

/** "שחקנים" of a volleyball game: a table per team with each player's points and a bar scaled to
 * the top scorer. Phones pick the team with the pills; from 48rem both show side by side. */
export function VolleyballPoints({ boxscore }: { boxscore: Boxscore }) {
  const model = buildVolleyball(boxscore);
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
    <SectionCard id={TITLE_ID} title="שחקנים" bare>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="columns" />
      )}
      {model.hasPoints ? (
        <p className={styles.note}>
          נקודות השחקן: התקפה, חסימה והגשה. נקודה שלא נרשמה לשחקן היא טעות של היריבה.
        </p>
      ) : null}
    </SectionCard>
  );
}
