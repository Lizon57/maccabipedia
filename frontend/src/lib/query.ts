// How a page's address is read: the one reader of its query (T149). Pure.

/** An address's query, as Next's `searchParams` gives it. */
export type QueryParams = Readonly<Record<string, string | string[] | undefined>>;

/** The value of a parameter, trimmed: the first of a repeated one, "" for none. */
export function firstValue(params: QueryParams, name: string): string {
  const value = params[name];
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

/** "?a=b" of these parameters alone, as they stand in the address; "" for none. */
export function keptQuery(params: QueryParams, names: readonly string[]): string {
  const kept = new URLSearchParams(
    names.flatMap((name) => {
      const value = firstValue(params, name);
      return value === "" ? [] : [[name, value]];
    }),
  ).toString();
  return kept === "" ? "" : `?${kept}`;
}

export function readOneOf<T extends string>(known: readonly T[], text: string): T | null {
  return known.find((each) => each === text) ?? null;
}

/** `1990`; null for anything else. */
export function readDecade(text: string): number | null {
  return /^(19|20)\d0$/.test(text) ? Number(text) : null;
}

/** How many of a list are shown: `first` at least. */
export function readShown(text: string, first: number): number {
  return /^\d{1,4}$/.test(text) ? Math.max(first, Number(text)) : first;
}
