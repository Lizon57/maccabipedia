import { NameLink } from "@/components/ui/links/name-link";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { PersonName } from "@/lib/game/side";

/** A player in a team's table, in every sport: his name, a link over the whole cell when he has a
 * page; "לא ידוע" for the wiki's stand-in. */
export function PlayerName({ person }: { person: PersonName }) {
  return person.placeholder ? (
    <ValueOrUnknown value={null} />
  ) : (
    <NameLink href={person.href} cover>
      {person.name}
    </NameLink>
  );
}

/** The number cell's content. A shirt number 0 is a number: test for null, never for truthiness. */
export function ShirtNumber({ number }: { number: number | null }) {
  return number === null ? <span className="sr-only">מספר לא ידוע</span> : number;
}
