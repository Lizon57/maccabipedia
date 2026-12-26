// The tabs by kind of competition, shared by the season page's games, "שיאנים" and the season
// numbers (T79): a kind's word, and when a season has only one kind so no tab list is drawn. Pure.
import { type CompetitionKind, KIND_LABEL, LEADERS_ALL_LABEL } from "./labels";

/** A tab's kind: a kind of competition, or `all` (every official game). */
export type TabKind = CompetitionKind | "all";

export function kindLabel(kind: TabKind): string {
  return kind === "all" ? LEADERS_ALL_LABEL : KIND_LABEL[kind];
}

/** One real kind that has every game says the same as "all": no tab list. ``kinds`` is the
 * blocks' kinds, `all` among them, each with its games. */
export function repeatsAll(kinds: readonly { kind: TabKind; games: number }[]): boolean {
  const real = kinds.filter((kind) => kind.kind !== "all");
  const allGames = kinds.find((kind) => kind.kind === "all")?.games ?? kinds[0]?.games ?? 0;
  return real.length === 0 || (real.length === 1 && real[0]?.games === allGames);
}
