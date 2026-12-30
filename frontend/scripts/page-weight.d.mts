// Types for what the browser tests (TypeScript) read of the plain-JS weights.
type Weight = Readonly<{ total: number; limit: number; room: number }>;
type Weights = Readonly<{
  shared: Weight;
  rows: readonly (Weight & Readonly<{ type: string; own: number }>)[];
}>;
export const OWN_KB: Readonly<Record<string, number>>;
export function weigh(loaded: Readonly<Record<string, ReadonlyMap<string, number>>>): Weights;
export function weightLines(weights: Weights): string[];
export function overWeight(weights: Weights): string[];
