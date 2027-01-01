// Made-up rows for the tickets portal's tests.
import type { Sport, TicketGame, TicketItem, TicketList } from "@/lib/api/types";
import { type Filters, KINDS, parseFilters } from "./filters";
import { type TicketRow, ticketRows } from "./select";

export function game(id: number, over: Partial<TicketGame> = {}): TicketGame {
  return {
    id,
    played_on: "2004-08-07",
    opponent: "הפועל חיפה",
    club_id: 1,
    competition: "ליגת העל",
    group: "league",
    score: { maccabi: 4, opponent: 0 },
    result: "win",
    final: false,
    ...over,
  };
}

export function item(id: number, over: Partial<TicketItem> = {}): TicketItem {
  return {
    kind: "ticket",
    wiki_page_id: id,
    played_on: "2004-08-07",
    seasons: ["2004/05"],
    search: "",
    games: [game(id)],
    ...over,
  };
}

export const list = (items: TicketItem[], sport: Sport = "football"): TicketList => ({
  sport,
  items,
  clubs: [
    { id: 1, name: "הפועל חיפה" },
    { id: 2, name: "הפועל תל אביב" },
  ],
});

export const rows = (items: TicketItem[], sport: Sport = "football"): TicketRow[] =>
  ticketRows([list(items, sport)]);

export const filters = (query: Record<string, string> = {}): Filters => parseFilters(query, KINDS);
