// The leaders (T42, T60) as data: the API's `Leaders` into cards of ranked rows, in a tab per kind
// of competition. Knows nothing of a page, only of the sport and an id prefix, so the season and the
// opponent page take it as it is. Pure.
import type { LeaderKindName, LeaderStatName, Leaders, Sport } from "./api/types";
import { kindLabel, repeatsAll } from "./kinds";
import {
  LEADER_BASKETBALL_ASSISTS,
  LEADER_TITLE,
  LEADERS_NONE_TEXT,
  LEADERS_TITLE,
  leadersCappedText,
  leadersMissingText,
  leadersNotEnoughText,
  leadersPartialText,
  playersCountText,
} from "./labels";
import { playerHref } from "./routes";

/** Rows a card shows before "עוד": 5 (owner, 2026-12-27), and 10 in volleyball, which has two cards. */
export const FIRST_ROWS = { football: 5, basketball: 5, volleyball: 10 } as const;
/** The most rows one press of "עוד" adds. */
export const MORE_ROWS = 10;

export type LeaderRowModel = {
  /** Unique in its card: the index into the block's people. */
  key: number;
  /** Ties share a place (1, 2, 3, 3, 3, 6). */
  place: number;
  /** Every row in place 1 is marked. */
  first: boolean;
  name: string;
  href: string | null;
  value: number;
};

/** A person of the block: one list shared by every card, so a name is sent once. */
export type LeaderPerson = { name: string; href: string | null };

export type LeaderCardModel = {
  stat: LeaderStatName;
  /** Also the key under which the card keeps its opened rows. */
  id: string;
  title: string;
  countText: string;
  /** The rows sent, best first, as [index into `people`, value]: the card shows the first `firstRows`
   * and what "עוד" opens. Small on purpose: every row of every card travels to the browser. */
  rows: [number, number][];
  /** The block's one list of people (the same array in every card). */
  people: LeaderPerson[];
  firstRows: number;
  /** "לפי 3 משחקים מתוך 12", when the list is recorded in only some of the games. */
  partial: string | null;
  /** "30 הראשונים מתוך 492", when the list sends only its first rows (`rows` is shorter than the
   * count); the card says it once every row it has is open. */
  capped: string | null;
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
  return values.map((value) => values.indexOf(value) + 1);
}

/** The rows of a card as the page draws them: place (ties share one), who, and the number. */
export function rowsOf(card: Pick<LeaderCardModel, "rows" | "people">): LeaderRowModel[] {
  const places = ranksOf(card.rows.map(([, value]) => value));
  return card.rows.map(([at, value], index) => {
    const place = places[index] ?? index + 1;
    const person = card.people[at];
    return {
      key: at,
      place,
      first: place === 1,
      name: person?.name ?? "",
      href: person?.href ?? null,
      value,
    };
  });
}

function titleOf(sport: Sport, stat: LeaderStatName): string {
  return sport === "basketball" && stat === "assists"
    ? LEADER_BASKETBALL_ASSISTS
    : LEADER_TITLE[stat];
}

/** The leaders to show, or null when "all" has no list with rows and none withheld (no section then).
 * It opens on the first tab with a list; with none in any, the section says so in one sentence.
 * ``prefix`` starts the ids of the panels, so two blocks on a page never share one. */
export function leadersModel(
  data: Leaders | null,
  sport: Sport,
  prefix: string,
): LeadersModel | null {
  if (data === null) return null;
  const index = new Map(data.people.map((person, at) => [person.id, at]));
  const people: LeaderPerson[] = data.people.map((person) => ({
    name: person.name,
    href: playerHref(person),
  }));
  const kinds = data.kinds.map((kind): LeaderKindModel => {
    const cards: LeaderCardModel[] = [];
    const missing: string[] = [];
    const notEnough: string[] = [];
    for (const list of kind.lists) {
      const title = titleOf(sport, list.stat);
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
        rows: list.rows.map((row): [number, number] => [index.get(row.person_id) ?? 0, row.value]),
        people,
        firstRows: FIRST_ROWS[sport],
        partial: list.recorded < kind.games ? leadersPartialText(list.recorded, kind.games) : null,
        capped:
          list.count > list.rows.length ? leadersCappedText(list.rows.length, list.count) : null,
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
