// A venue's page as the API sends it, of as many games as a test asks.
import type { VenuePage } from "../api/types";
import { twoNames } from "../opponent/opponent.fixtures";

/** A place of `count` games: 1, 2 to 5 (no memory games or leaders, as the API), or more. */
export function venuePage(count: number, changes: Partial<VenuePage> = {}): VenuePage {
  const club = twoNames();
  const [view] = club.views;
  const [first] = club.games;
  if (view === undefined || first === undefined) throw new Error("no games in the fixture");
  const full = count > 5;
  const record = { ...view.record, games: count, wins: count, draws: 0, losses: 0, no_result: 0 };
  return {
    sport: "football",
    id: 55,
    name: "אצטדיון אפאס",
    city: "אלקמאר",
    country: "הולנד",
    opened: 2006,
    seats: 19478,
    home_games: 0,
    view: {
      record,
      competitions: [{ id: 1, name: "ליגת העל", record }],
      places: [{ place: "away", record }],
      memory: full ? { biggest_win: null, biggest_loss: null, first: first, last: first } : null,
      leaders: full ? view.leaders : null,
    },
    games: Array.from({ length: Math.min(count, 10) }, (_, i) => ({
      ...first,
      id: first.id + i,
      venue_page_id: 55,
    })),
    ...changes,
  };
}
