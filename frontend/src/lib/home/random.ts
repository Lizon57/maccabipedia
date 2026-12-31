// A random page of a kind and a branch (T158): its address, which picks the page at the press, and the
// pick. Pure; the route is `app/random/[kind]/[sport]`.
import type { Sport } from "../api/types";

export const RANDOM_KINDS = [
  "season",
  "game",
  "player",
  "opponent",
  "venue",
  "competition",
  "song",
] as const;
export type RandomKind = (typeof RANDOM_KINDS)[number];

export const parseRandomKind = (value: string): RandomKind | null =>
  RANDOM_KINDS.find((kind) => kind === value) ?? null;

export const randomPath = (kind: RandomKind, sport: Sport): string => `/random/${kind}/${sport}`;

/** One of them, each as likely; null of none. `random` is in [0, 1), as `Math.random` gives. */
export function pickOne<T>(items: readonly T[], random: number): T | null {
  return items[Math.floor(random * items.length)] ?? null;
}
