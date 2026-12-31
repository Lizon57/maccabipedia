import type { ReactNode } from "react";
import type { LegendGroup } from "@/components/ui/legend";
import { NamesLine } from "@/components/ui/links/names-line";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs/tabs";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { GamePlayerRow, GameSide, LinePerson } from "@/lib/game/side";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideCoachPlace } from "@/lib/notes/places";
import { TeamHeading, TeamTabLabel } from "./team-heading";

type Props<Side> = {
  /** The id of the section's title. */
  id: string;
  title: string;
  legend?: LegendGroup[];
  /** From 48rem: the teams side by side, or one under the other. */
  wide: "columns" | "stacked";
  sides: Side[];
  at: NoteNumbers;
  teamClass: (side: Side) => string | undefined;
  table: (side: Side) => ReactNode;
  /** The lines under a team's table. */
  under: (side: Side) => ReactNode;
};

/** The team tables of a game, in every sport: per team its name with the coach, the table and the
 * lines under it. Phones pick the team with the pills; a team alone has no tabs. */
export function TeamTables<Side extends GameSide<GamePlayerRow>>({
  id,
  title,
  legend,
  wide,
  sides,
  at,
  teamClass,
  table,
  under,
}: Props<Side>) {
  const single = sides.length === 1;
  const tabs = sides.map((side) => ({
    key: side.side,
    label: <TeamTabLabel name={side.teamName} />,
    name: side.teamName,
    content: (
      <div className={teamClass(side)}>
        <TeamHeading
          name={side.teamName}
          coach={side.coach}
          coachPage={side.coachPage}
          single={single}
          note={at[sideCoachPlace(side.side)]}
        />
        {table(side)}
        {under(side)}
      </div>
    ),
  }));
  return (
    <SectionCard id={id} title={title} legend={legend}>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide={wide} />
      )}
    </SectionCard>
  );
}

/** The line of names under a table: "על הספסל", "לא שיחקו". Nothing with nobody in it. */
export function PeopleLine({ label, people }: { label: string; people: readonly LinePerson[] }) {
  if (people.length === 0) return null;
  return (
    <NamesLine
      label={label}
      items={people.map(({ name, placeholder, href, after }) => ({
        name: placeholder ? <ValueOrUnknown value={null} /> : name,
        href,
        after,
      }))}
    />
  );
}
