// The leaders (T42, T60) as data: the API's `Leaders` into cards of ranked rows, in a tab per kind
// of competition. Knows nothing of a page, only of the sport and an id prefix, so the season and the
// opponent page take it as it is; the players portal fills the same model (`players/leaders.ts`). Pure.
import type {
  LeaderFull,
  LeaderKindName,
  LeaderStatName,
  Leaders,
  PersonRef,
  PlayerLeadersFull,
  Sport,
} from "./api/types";
import { kindLabel, repeatsAll } from "./kinds";
import {
  LEADER_BASKETBALL_ASSISTS,
  LEADER_TITLE,
  LEADERS_NONE_TEXT,
  LEADERS_TITLE,
  leadersMissingText,
  leadersNotEnoughText,
  leadersPartialText,
  playersCountText,
} from "./labels";
import { playerHref } from "./routes";

/** Rows a card shows, in every sport and at every width; open, the rest scroll in the same room
 * (owner, 2026-12-27). */
export const FIRST_ROWS = 7;

export type LeaderRowModel = {
  /** Unique in its card, and the same in the full list: the player's address. */
  key: string;
  /** Ties share a place (1, 2, 3, 3, 3, 6). */
  place: number;
  /** Every row in place 1 is marked. */
  first: boolean;
  name: string;
  href: string | null;
  value: number;
  /** Some game of his lacks the number (the players portal, T44): "*" after it. */
  partial?: true;
};

/** A person of the block: one list shared by every card, so a name is sent once. */
export type LeaderPerson = { name: string; href: string | null };

export type LeaderCardModel = {
  stat: LeaderStatName;
  /** Also the key under which the card keeps its opened rows. */
  id: string;
  title: string;
  countText: string;
  /** The rows sent, best first, as [index into `people`, value]: the card shows the first
   * ones until it is opened. Small on purpose: every row of every card travels to the browser. */
  rows: [number, number, true?][];
  /** The block's one list of people (the same array in every card). */
  people: LeaderPerson[];
  /** "לפי 3 משחקים מתוך 12", when the list is recorded in only some of the games. */
  partial: string | null;
  /** The API's address of everyone in the list, asked when the card is opened; null when `rows`
   * is everyone. */
  fullList: string | null;
  /** An average: the digits after the point its numbers are written with. */
  decimals?: number;
  /** What a card with no rows says (a filtered list of players). */
  empty?: string;
};

export type LeaderKindModel = {
  kind: LeaderKindName;
  label: string;
  /** The panel's id, and so its `#` address. */
  panelId: string;
  cards: LeaderCardModel[];
  /** "במסגרת הזו אין נתונים על …": the lists nobody recorded in this kind; null: none. */
  missing: string | null;
  /** "… אין מספיק נתונים כדי לדרג …": recorded, but in under 80% of the games (season page). */
  notEnough: string | null;
  /** What a "*" after a number means (the players portal); it shows only while one is on screen. */
  star?: string;
  /** "לפחות 50 משחקים", under the cards of averages. */
  least?: string;
};

export type LeadersModel = {
  title: string;
  kinds: LeaderKindModel[];
  /** False: one kind to show, so no tab list (it would repeat "all"). */
  tabs: boolean;
  /** The tab that opens: the first with a list, in the tabs' order (0 is "all", the usual). */
  first: number;
  /** No kind has a list to show: this one sentence is all the section holds (no tabs, no notes). */
  none: string | null;
  /** Volleyball has two cards only: two columns at every width. */
  narrow: boolean;
};

/** The place of each row of a list ordered best first: the first row of its value, plus one. */
export function ranksOf(values: readonly number[]): number[] {
  const places: number[] = [];
  for (const [index, value] of values.entries()) {
    const tied = index > 0 && values[index - 1] === value;
    places.push(tied ? (places[index - 1] as number) : index + 1);
  }
  return places;
}

/** The rows of a card as the page draws them: place (ties share one), who, and the number. */
export function rowsOf(card: Pick<LeaderCardModel, "rows" | "people">): LeaderRowModel[] {
  const places = ranksOf(card.rows.map(([, value]) => value));
  return card.rows.map(([at, value, partial], index) => {
    const place = places[index] ?? index + 1;
    const person = card.people[at];
    const name = person?.name ?? "";
    const href = person?.href ?? null;
    return {
      key: href ?? `${index}.${name}`,
      place,
      first: place === 1,
      name,
      href,
      value,
      ...(partial && { partial }),
    };
  });
}

type ApiRow = { person_id: number; value: number; partial?: boolean };

/** The people and rows of a card, from the API's people and one of its lists. */
export function cardRows(
  given: readonly PersonRef[],
): [LeaderPerson[], (rows: ApiRow[]) => LeaderCardModel["rows"]] {
  const index = new Map(given.map((person, at) => [person.id, at]));
  const people = given.map((person) => ({ name: person.name, href: playerHref(person) }));
  return [
    people,
    (rows) =>
      rows.map((row): LeaderCardModel["rows"][number] => {
        const at = index.get(row.person_id) ?? 0;
        return row.partial ? [at, row.value, true] : [at, row.value];
      }),
  ];
}

/** The whole list, as a card draws it: it takes the place of the rows the page sent. */
export function fullRows(
  answer: LeaderFull | PlayerLeadersFull,
): Pick<LeaderCardModel, "rows" | "people"> {
  const [people, rows] = cardRows(answer.people);
  return { people, rows: rows("list" in answer ? answer.list.rows : answer.rows) };
}

/** A list's title, one word for each on every page. */
export function leaderTitle(sport: Sport, stat: LeaderStatName): string {
  return sport === "basketball" && stat === "assists"
    ? LEADER_BASKETBALL_ASSISTS
    : LEADER_TITLE[stat];
}

/** The leaders to show, or null when "all" has no list with rows and none withheld (no section then).
 * It opens on the first tab with a list; with none in any, the section says so in one sentence.
 * ``prefix`` starts the ids of the panels, so two blocks on a page never share one.
 * ``address`` gives the API's address of a whole list, for a page that sends only its first rows.
 * ``partialFoot`` off: no "לפי N משחקים" under a list recorded in only some of the games. */
export function leadersModel(
  data: Leaders | null,
  sport: Sport,
  prefix: string,
  address?: (kind: LeaderKindName, stat: LeaderStatName) => string,
  partialFoot = true,
): LeadersModel | null {
  if (data === null) return null;
  const [people, rowsAs] = cardRows(data.people);
  const kinds = data.kinds.map((kind): LeaderKindModel => {
    const cards: LeaderCardModel[] = [];
    const missing: string[] = [];
    const notEnough: string[] = [];
    for (const list of kind.lists) {
      const title = leaderTitle(sport, list.stat);
      if (list.recorded === 0) {
        missing.push(title);
        continue;
      }
      if (!list.ranked) {
        notEnough.push(title);
        continue;
      }
      if (list.rows.length === 0) continue; // recorded, and nobody above 0: nothing to rank
      const id = `${prefix}-${kind.kind}-${list.stat}`;
      cards.push({
        stat: list.stat,
        id,
        title,
        countText: playersCountText(list.count),
        rows: rowsAs(list.rows),
        people,
        partial:
          partialFoot && list.recorded < kind.games
            ? leadersPartialText(list.recorded, kind.games)
            : null,
        fullList: list.count > list.rows.length ? (address?.(kind.kind, list.stat) ?? null) : null,
      });
    }
    return {
      kind: kind.kind,
      label: kindLabel(kind.kind),
      panelId: `${prefix}-${kind.kind}`,
      cards,
      missing: missing.length > 0 ? leadersMissingText(missing) : null,
      notEnough: notEnough.length > 0 ? leadersNotEnoughText(notEnough) : null,
    };
  });
  const [all] = kinds;
  // A season that records too little to rank still shows the section, with the note.
  if (all === undefined || (all.cards.length === 0 && all.notEnough === null)) return null;
  // One real kind that has every game says the same as "all": no tabs.
  const repeats = repeatsAll(data.kinds);
  const shown = repeats ? [all] : kinds;
  const first = shown.findIndex((kind) => kind.cards.length > 0);
  return {
    title: LEADERS_TITLE,
    kinds: shown,
    tabs: !repeats && first !== -1,
    first: Math.max(first, 0),
    none: first === -1 ? LEADERS_NONE_TEXT : null,
    narrow: sport === "volleyball",
  };
}
