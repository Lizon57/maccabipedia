// The card from a player's page to his coach page and back (T171), for one who has both.

import type { CareerSummary, PersonRef } from "../api/types";
import { formatNumber } from "../format";
import {
  appearancesWord,
  gamesWord,
  OTHER_PAGE_LABEL,
  otherCareerText,
  spellsText,
  titlesCountText,
} from "../labels";
import { coachHref, playerHref } from "../routes";
import { periodsOf, type SpanIn, yearsText } from "./rows";

/** What the other page is of. */
export type OtherCareer = "coach" | "player";

export type OtherCareerModel = {
  href: string;
  count: string;
  word: string;
  /** "ניר קלינגר גם אימן את מכבי". */
  title: string;
  /** His periods there, then his titles when he has any. `ltr`: all digits. */
  facts: { text: string; ltr: boolean }[];
  /** "לעמוד המאמן". */
  go: string;
};

/** Up to two periods with their months; more are their number and the years they span. */
export function periodFacts(periods: readonly SpanIn[]): OtherCareerModel["facts"] {
  const [first] = periods;
  const last = periods.at(-1);
  if (periods.length < 3 || first === undefined || last === undefined) {
    return periodsOf(periods).items;
  }
  return [
    { text: spellsText(periods.length), ltr: false },
    yearsText({ ...last, first_game: first.first_game }),
  ];
}

export function otherCareerModel(
  person: PersonRef,
  other: OtherCareer,
  summary: CareerSummary | null,
): OtherCareerModel | null {
  if (summary === null) return null;
  const href = (other === "coach" ? coachHref : playerHref)({ id: person.id, has_page: true });
  if (href === null) return null;
  const { games, titles, periods } = summary;
  const now = periods.some((period) => period.current);
  return {
    href,
    count: formatNumber(games),
    word: other === "coach" ? gamesWord(games) : appearancesWord(games),
    title: `${person.name} ${otherCareerText(other, now)}`,
    facts: [
      ...periodFacts(periods),
      ...(titles > 0 ? [{ text: titlesCountText(titles), ltr: false }] : []),
    ],
    go: OTHER_PAGE_LABEL[other],
  };
}
