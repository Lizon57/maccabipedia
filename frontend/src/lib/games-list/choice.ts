// What the reader chose that filters a list of games (T19, T116), as pure functions: a name and
// the rows of a balance table.
//
// A row key says what the row is: `c:<competition group id>` or `p:<home | away | neutral>`.
// Rows of the same kind add up (league, cup: games of either); the two kinds narrow each other
// (league and home: home league games). Nothing chosen of a kind means no filter of that kind.

export type RowKey = string;

export const competitionKey = (groupId: number): RowKey => `c:${groupId}`;
export const placeKey = (place: "home" | "away" | "neutral"): RowKey => `p:${place}`;

const isCompetition = (key: RowKey): boolean => key.startsWith("c:");
const isPlace = (key: RowKey): boolean => key.startsWith("p:");

/** What a game offers to the choice. `name`: the name of the time, null chosen being every name.
 * `place` is null when home / away is unknown: such a game
 * is in the total only, so any chosen place leaves it out. */
export type Pickable = { name: string; competition: RowKey; place: RowKey | null };

/** The rows after a press: a second press lets go. */
export function toggleRow(rows: readonly RowKey[], key: RowKey): RowKey[] {
  return rows.includes(key) ? rows.filter((row) => row !== key) : [...rows, key];
}

/** The rows that a view has, in the order chosen: a name change keeps the rest and drops others. */
export function keepRows(rows: readonly RowKey[], available: readonly RowKey[]): RowKey[] {
  return rows.filter((row) => available.includes(row));
}

/** Whether a game shows: it is of the chosen name (null: every name), of any chosen competition
 * (none chosen: any) and of any chosen place (none chosen: any). */
export function matches(game: Pickable, name: string | null, rows: readonly RowKey[]): boolean {
  if (name !== null && game.name !== name) return false;
  const competitions = rows.filter(isCompetition);
  if (competitions.length > 0 && !competitions.includes(game.competition)) return false;
  const places = rows.filter(isPlace);
  return places.length === 0 || (game.place !== null && places.includes(game.place));
}

/** "ליגת העל, בית": the chosen rows by name, in the table's order (`order` is the view's rows). */
export function choiceText(
  rows: readonly RowKey[],
  order: readonly { key: RowKey; label: string }[],
): string {
  return order
    .filter((row) => rows.includes(row.key))
    .map((row) => row.label)
    .join(", ");
}
