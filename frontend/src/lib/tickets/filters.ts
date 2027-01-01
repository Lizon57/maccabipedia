// The tickets portal's filters and their address (T183). The only file that knows the parameter
// names: the box, the shelves, the menu and the other pages' tiles ask `paths.tickets(...)`.
import type { Sport, TicketGroupName } from "@/lib/api/types";
import { FIRST_SHOWN } from "@/lib/browse";
import { SPORTS } from "@/lib/params";
import { firstValue, type QueryParams, readOneOf, readShown } from "@/lib/query";

export const KINDS = ["ticket", "card"] as const;
export type TicketKind = (typeof KINDS)[number];

export const GROUPS: readonly TicketGroupName[] = ["league", "cup", "international"];

/** The branch when nothing says otherwise; its address has no `sport`. */
export const DEFAULT_SPORT: Sport = "football";

export type Filters = {
  sport: Sport;
  /** The text typed in the box, trimmed. */
  q: string;
  /** `2007-08` or `2020`. */
  season: string | null;
  /** The club's group ID, as text: the box's lists compare it so. */
  opponent: string | null;
  kind: TicketKind | null;
  group: TicketGroupName | null;
  /** How many results are shown. */
  show: number;
};

/** What a link may ask for: a missing or null part is not filtered. */
export type TicketsAddress = {
  sport?: Sport | null;
  q?: string | null;
  season?: string | null;
  opponent?: number | string | null;
  kind?: TicketKind | null;
  group?: TicketGroupName | null;
  show?: number;
};

/** A season's address value: its label with the slash a hyphen, as in the season pages. */
export const seasonValue = (label: string): string => label.replace("/", "-");

const CLUB_ID = /^[1-9]\d{0,8}$/;

/** The filters of an address's query. An unknown value is ignored, a repeated one is read as its
 * first; only the model knows the seasons and clubs. `kinds`: the portal's chips. */
export function parseFilters(params: QueryParams, kinds: readonly TicketKind[]): Filters {
  const first = (name: string) => firstValue(params, name);
  const opponent = first("opponent");
  return {
    sport: readOneOf(SPORTS, first("sport")) ?? DEFAULT_SPORT,
    q: first("q"),
    season: first("season") || null,
    opponent: CLUB_ID.test(opponent) ? opponent : null,
    kind: readOneOf(kinds, first("kind")),
    group: readOneOf(GROUPS, first("group")),
    show: readShown(first("show"), FIRST_SHOWN),
  };
}

/** True when the reader chose anything; a branch alone is no filter (its shelves are drawn). */
export function isFiltered({ q, season, opponent, kind, group }: Filters): boolean {
  return q !== "" || season !== null || opponent !== null || kind !== null || group !== null;
}

/** The query of an address (no `?`): the chosen parts only, in a fixed order. Empty for none. */
export function ticketsQuery(address: TicketsAddress): string {
  const query = new URLSearchParams();
  if (address.sport && address.sport !== DEFAULT_SPORT) query.set("sport", address.sport);
  const results = new URLSearchParams();
  const q = address.q?.trim();
  if (q) results.set("q", q);
  if (address.season) results.set("season", address.season);
  if (address.opponent) results.set("opponent", String(address.opponent));
  if (address.kind) results.set("kind", address.kind);
  if (address.group) results.set("group", address.group);
  // "Show" is only worth a place in an address that has results.
  if (results.size > 0 && address.show !== undefined && address.show > FIRST_SHOWN) {
    results.set("show", String(address.show));
  }
  return new URLSearchParams([...query, ...results]).toString();
}

/** True when the address has results, not only a branch's shelves. */
export const opensAtResults = (address: TicketsAddress): boolean =>
  Boolean(address.q?.trim() || address.season || address.opponent || address.kind || address.group);

/** The filters after a change in the box, the results shown from the start. Another branch has
 * other clubs, so it drops the opponent; a press on the chosen branch goes back to football. */
export function changed(last: Filters, change: Partial<Filters>): Filters {
  const sport = "sport" in change ? (change.sport ?? DEFAULT_SPORT) : last.sport;
  const opponent = sport === last.sport ? last.opponent : null;
  return { ...last, opponent, ...change, sport, show: FIRST_SHOWN };
}
