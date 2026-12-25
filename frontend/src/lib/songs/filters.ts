// The portal's filters and their address (T50). This is the only file that knows the parameter
// names: the banner, the shelves, the menu and the song page only ask `paths.songs(...)` for an
// address, so the filter box can be redesigned, or removed, alone.
import type { SongKindName, Sport } from "@/lib/api/types";
import { SPORTS } from "@/lib/params";

export const KINDS: readonly SongKindName[] = ["stands", "player", "studio", "championship"];

/** How many songs the results show at first, and how many more each "עוד שירים" adds. */
export const FIRST_SHOWN = 20;
export const MORE_SHOWN = 40;

/** The `season` value of the songs with no season. */
export const UNKNOWN_SEASON = "unknown";

/** A season's address value: its label with the slash a hyphen, as in the season pages (`2007-08`). */
export function seasonValue(label: string | null): string {
  return label === null ? UNKNOWN_SEASON : label.replace("/", "-");
}

export type Filters = {
  /** The text typed in the box, trimmed. */
  q: string;
  kind: SongKindName | null;
  sport: Sport | null;
  /** `2007-08`, `2020` or `unknown`. */
  season: string | null;
  org: string | null;
  /** How many results are shown. */
  show: number;
  /** A repeated or unknown value in the address: the empty result, never a 404. */
  invalid: boolean;
};

/** What a link may ask for: a missing or null part is not filtered. */
export type SongsAddress = {
  q?: string | null;
  kind?: SongKindName | null;
  sport?: Sport | null;
  season?: string | null;
  org?: string | null;
  show?: number;
};

const NAMES = ["q", "kind", "sport", "season", "org", "show"] as const;
type Params = Readonly<Record<string, string | string[] | undefined>>;

/** The filters of an address's query (Next's `searchParams`). */
export function parseFilters(params: Params): Filters {
  const filters: Filters = {
    q: "",
    kind: null,
    sport: null,
    season: null,
    org: null,
    show: FIRST_SHOWN,
    invalid: false,
  };
  const one = (name: (typeof NAMES)[number]): string => {
    const value = params[name];
    if (Array.isArray(value)) {
      if (value.length > 1) filters.invalid = true; // a repeated value is no one's choice
      return (value[0] ?? "").trim();
    }
    return (value ?? "").trim();
  };
  filters.q = one("q");
  const kind = one("kind");
  if (kind !== "") {
    const found = KINDS.find((known) => known === kind);
    if (found === undefined) filters.invalid = true;
    else filters.kind = found;
  }
  const sport = one("sport");
  if (sport !== "") {
    const found = SPORTS.find((known) => known === sport);
    if (found === undefined) filters.invalid = true;
    else filters.sport = found;
  }
  filters.season = one("season") || null;
  filters.org = one("org") || null;
  const show = one("show");
  if (/^\d{1,4}$/.test(show)) filters.show = Math.max(FIRST_SHOWN, Number(show));
  return filters;
}

/** True when the reader chose anything (a bad value counts: it gives the empty result). */
export function isFiltered(filters: Filters): boolean {
  return (
    filters.q !== "" ||
    filters.kind !== null ||
    filters.sport !== null ||
    filters.season !== null ||
    filters.org !== null ||
    filters.invalid
  );
}

/** The query of an address (no `?`): the chosen parts only, in a fixed order. Empty for none. */
export function songsQuery(address: SongsAddress): string {
  const query = new URLSearchParams();
  const q = address.q?.trim();
  if (q) query.set("q", q);
  if (address.kind) query.set("kind", address.kind);
  if (address.sport) query.set("sport", address.sport);
  if (address.season) query.set("season", address.season);
  if (address.org) query.set("org", address.org);
  const chosen = query.size > 0;
  // "Show" is only worth a place in an address that has results.
  if (chosen && address.show !== undefined && address.show > FIRST_SHOWN) {
    query.set("show", String(address.show));
  }
  return query.toString();
}

/** The address of a filter's current state, to change one part: the same filters, the results
 * shown from the start. */
export function withFilters(filters: Filters, change: SongsAddress): SongsAddress {
  return {
    q: filters.q,
    kind: filters.kind,
    sport: filters.sport,
    season: filters.season,
    org: filters.org,
    ...change,
  };
}

/** The kind chips' words. */
export const KIND_CHIP_LABEL: Readonly<Record<SongKindName, string>> = {
  stands: "יציע",
  player: "שחקן",
  studio: "אולפן",
  championship: "אליפות",
};

/** The parameter that only asks for more results of the same list: a press of "עוד שירים" keeps the
 * cards on screen instead of showing the list loader (T61). */
export const SHOW_PARAM = "show";
