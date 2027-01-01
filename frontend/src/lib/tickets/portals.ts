// The two portals of one code (T183, T193): everything that differs between them is data here. The
// browser loads it, and a model carries only the key: functions do not pass from server to client.
// `filters.ts` must not import it: `routes.ts` imports `filters.ts`.
import type { Sport } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { POSTERS_TITLE, SPORT_LABEL, TICKETS_TITLE } from "@/lib/labels";
import { paths } from "@/lib/routes";
import { KINDS, type TicketKind, type TicketsAddress } from "./filters";

export type PortalKey = "tickets" | "posters";

export type ShelfKey = "season" | "europe" | "cards" | "oldest" | "derby" | "finals";

/** What a list holds, by its number of items and of season cards among them: the words name only
 * what is there. */
export type Holds = "items" | "cards" | "both";

/** "כרטיס אחד", "כרטיסים", "כל הכרטיסים". */
export type Noun = { one: string; many: string; all: string };

export type Portal = {
  path: (address?: TicketsAddress) => string;
  /** Where the box's form goes with no scripts. */
  action: string;
  /** The chips of "סוג הפריט"; none: there is one kind. */
  kinds: readonly TicketKind[];
  /** The shelves, in their order. */
  shelves: readonly ShelfKey[];
  title: string;
  description: string;
  searchLabel: string;
  empty: { title: string; text: string; all: string };
  failTitle: string;
  waitText: string;
  /** `cards` and `both` only where there are season cards. */
  nouns: { items: Noun } & Partial<Record<"cards" | "both", Noun>>;
  banner: {
    label: string;
    title: string;
    collage: string;
    /** The slide's words. `branch`: the chosen branch's rows. */
    text: (sport: Sport, branch: readonly BannerRow[]) => string;
    /** The button to the newest full season; with none, to all of `kind`, if there are kinds. */
    season: (label: string) => string;
    all: { label: string; kind: TicketKind } | null;
  };
};

type BannerRow = { kind: string; played_on: string | null };

/** The year of the oldest and of the newest day among the rows; null with no day. */
function years(rows: readonly BannerRow[]): { first: string; last: string } | null {
  const days = rows.flatMap((row) => (row.played_on === null ? [] : [row.played_on])).sort();
  const [first] = days;
  const last = days.at(-1);
  if (first === undefined || last === undefined) return null;
  return { first: first.slice(0, 4), last: last.slice(0, 4) };
}

/** "1,488 כרטיסי משחק ו־30 מנויים בכדורגל, מ־1935 ועד היום.": only what the branch has. */
function ticketsText(sport: Sport, branch: readonly BannerRow[]): string {
  const dated = branch.filter((row) => row.kind === "ticket");
  const tickets = dated.length;
  const cards = branch.length - tickets;
  const first = tickets === 1 ? "כרטיס משחק אחד" : `${formatNumber(tickets)} כרטיסי משחק`;
  const more = cards === 1 ? " ומנוי אחד" : ` ו־${formatNumber(cards)} מנויים`;
  const found = years(dated);
  const since = found === null ? "" : `, מ־${found.first} ועד היום`;
  return `${first}${cards === 0 ? "" : more} ב${SPORT_LABEL[sport]}${since}.`;
}

/** "290 כרזות בכדורגל, מ־1927 עד 2006.": the years we have; "ועד היום" would
 * be false for football, whose last is of 2006. */
function postersText(sport: Sport, branch: readonly BannerRow[]): string {
  const count = branch.length === 1 ? "כרזה אחת" : `${formatNumber(branch.length)} כרזות`;
  const found = years(branch);
  let since = "";
  if (found !== null) {
    const until = found.last === found.first ? "" : ` עד ${found.last}`;
    since = `, מ־${found.first}${until}`;
  }
  return `${count} ב${SPORT_LABEL[sport]}${since}.`;
}

export const PORTALS: Readonly<Record<PortalKey, Portal>> = {
  tickets: {
    path: paths.tickets,
    action: "/tickets#results",
    kinds: KINDS,
    shelves: ["season", "europe", "cards", "derby", "finals"],
    title: TICKETS_TITLE,
    description:
      "כרטיסי המשחק והמנויים של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: חיפוש לפי יריבה, עונה ומפעל",
    searchLabel: "חיפוש כרטיס",
    empty: {
      title: "לא מצאנו כרטיס כזה",
      text: "אפשר לחפש לפי יריבה, עונה או תאריך, או לנקות את הסינון.",
      all: "לכל הכרטיסים",
    },
    failTitle: "הכרטיסים לא נטענו",
    waitText: "מסננים את הכרטיסים…",
    nouns: {
      items: { one: "כרטיס אחד", many: "כרטיסים", all: "כל הכרטיסים" },
      cards: { one: "מנוי אחד", many: "מנויים", all: "כל המנויים" },
      // one item is never both
      both: { one: TICKETS_TITLE, many: TICKETS_TITLE, all: "כל הכרטיסים והמנויים" },
    },
    banner: {
      label: "באנר הכרטיסים",
      title: "הכרטיס נשאר בכיס",
      collage: "tickets/banner/collage.webp",
      text: ticketsText,
      season: (label) => `לכרטיסי עונת ${label}`,
      all: { label: "לכל הכרטיסים", kind: "ticket" },
    },
  },
  posters: {
    path: paths.posters,
    action: "/posters#results",
    kinds: [],
    shelves: ["season", "europe", "oldest", "derby", "finals"],
    title: POSTERS_TITLE,
    description:
      "כרזות המשחק של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: חיפוש לפי יריבה, עונה ומפעל",
    searchLabel: "חיפוש כרזה",
    empty: {
      title: "לא מצאנו כרזה כזאת",
      text: "אפשר לחפש לפי יריבה, עונה או תאריך, או לנקות את הסינון.",
      all: "לכל הכרזות",
    },
    failTitle: "הכרזות לא נטענו",
    waitText: "מסננים את הכרזות…",
    nouns: { items: { one: "כרזה אחת", many: "כרזות", all: "כל הכרזות" } },
    banner: {
      label: "באנר הכרזות",
      title: "הכרזה על הקיר",
      collage: "posters/banner/collage.webp",
      text: postersText,
      season: (label) => `לכרזות עונת ${label}`,
      all: null,
    },
  },
};
