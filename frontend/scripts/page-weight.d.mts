// Types for what the browser tests (TypeScript) read of the plain-JS weights.
type Row = Readonly<{ type: string; total: number; cap: number; room: number }>;
export const CAP_KB: Readonly<Record<string, number>>;
export function weigh(
  loaded: readonly Readonly<{ page: string; files: ReadonlyMap<string, number> }>[],
): Row[];
export function weightLines(rows: readonly Row[]): string[];
export function overWeight(rows: readonly Row[]): string[];
