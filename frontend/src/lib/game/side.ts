// What a team's table holds in every sport (T129), and the two rules about its people: who a
// player is in a table, and who the coach is.
import type { Boxscore, BoxscoreSide, PlayerLine, TeamSide } from "../api/types";
import { coachHref, playerHref } from "../routes";

export type PersonName = {
  /** "" for the wiki's stand-in: it is never shown. */
  name: string;
  /** The wiki's stand-in for an unknown player: show "לא ידוע", muted. */
  placeholder: boolean;
  /** His player page, or null (off, the stand-in, or he has none): the name stays plain text. */
  href: string | null;
};

/** A player in the line of names under a table, with what follows his name ("(שוער)"). */
export type LinePerson = PersonName & { after?: string | null };

export type GamePlayerRow = PersonName & {
  line: number;
  number: number | null;
};

export type GameSide<Row extends GamePlayerRow> = {
  side: TeamSide;
  teamName: string;
  /** False when nobody listed on the team has a known shirt number: no מס׳ column. */
  showNumbers: boolean;
  rows: Row[];
  /** The coach's name; null shows "לא ידוע". */
  coach: string | null;
  /** His coach page, or null (an opponent's, or he has none): the name stays plain text. */
  coachPage: string | null;
};

export function personName(person: PlayerLine["person"]): PersonName {
  return {
    name: person.placeholder ? "" : person.name,
    placeholder: person.placeholder,
    href: person.placeholder ? null : playerHref(person),
  };
}

/** A placeholder coach is unknown, in every sport. */
export function coachName(coach: Boxscore["sides"][number]["coach"]): string | null {
  return coach && !coach.placeholder ? coach.name : null;
}

export function coachPage(coach: Boxscore["sides"][number]["coach"]): string | null {
  return coach && !coach.placeholder ? coachHref(coach) : null;
}

/** A side without its rows. `listed`: the lines the sport's table lists. */
export function sideHead(side: BoxscoreSide, listed: readonly PlayerLine[]) {
  return {
    side: side.side,
    teamName: side.team_name,
    showNumbers: listed.some((line) => line.number !== null),
    coach: coachName(side.coach),
    coachPage: coachPage(side.coach),
  };
}
