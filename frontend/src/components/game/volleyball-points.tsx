import type { CSSProperties } from "react";
import { DataTable, Td, Th } from "@/components/ui/data-table";
import { NameLink } from "@/components/ui/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import type { VolleyballModel, VolleyballSide } from "@/lib/game/volleyball";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideCoachPlace, sideRowPlace } from "@/lib/notes/places";
import { TeamHeading, TeamTabLabel } from "./team-heading";
import styles from "./volleyball-points.module.css";

const TITLE_ID = "players-title";

function Name({
  name,
  placeholder,
  href,
  cover = false,
}: {
  name: string;
  placeholder: boolean;
  href: string | null;
  cover?: boolean;
}) {
  if (placeholder) return <ValueOrUnknown value={null} />;
  return (
    <NameLink href={href} cover={cover}>
      {name}
    </NameLink>
  );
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
      <span className={cx(styles.value, muted && styles.zero)}>{points}</span>
      <span className={styles.room} aria-hidden="true">
        {share > 0 ? <span className={cx(styles.bar, styles[team])} style={style} /> : null}
      </span>
    </span>
  );
}

function SideTable({ side, at }: { side: VolleyballSide; at: NoteNumbers }) {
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
            <Th scope="row" className={styles["name-cell"]}>
              <Name name={row.name} placeholder={row.placeholder} href={row.href} cover />
              <NoteRef number={at[sideRowPlace(side.side, row.line)]} />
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
  if (side.notPlayed.length === 0) return null;
  return (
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
  );
}

/** "שחקנים" of a volleyball game: a table per team with each player's points and a bar scaled to
 * the top scorer. Phones pick the team with the pills; from 48rem both show side by side. */
export function VolleyballPoints({ model, at = {} }: { model: VolleyballModel; at?: NoteNumbers }) {
  const single = model.sides.length === 1;
  const tabs = model.sides.map((side) => ({
    key: side.side,
    label: <TeamTabLabel name={side.teamName} />,
    name: side.teamName,
    content: (
      <div className={styles.team}>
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
    <SectionCard id={TITLE_ID} title="שחקנים">
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="columns" />
      )}
    </SectionCard>
  );
}
