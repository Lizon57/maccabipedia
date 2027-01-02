// The join of every filtered list (T197): what a filter picks and offers is a rule, over any row and
// any record of what is chosen (null: nothing). The portals and the lists of players each bring their
// table of rules and their words. Pure.
import { formatNumber } from "../format";
import { searchKey } from "../search-key";
import type { FilterGroup } from "./filter-panel";

export type Rule<Row, Values> = {
  name: keyof Values & string;
  look: FilterGroup["look"];
  /** The row passes what is chosen; everything passes a filter with nothing chosen. */
  passes(row: Row, chosen: Values): boolean;
  /** Its values among a list's rows, in order. Another one in the address is not known. */
  choices(rows: readonly Row[]): Partial<Values>[];
};

/** Makes the rules of one kind of list. */
export const rulesFor =
  <Row, Values>() =>
  <N extends keyof Values & string>(
    name: N,
    look: FilterGroup["look"],
    valuesOf: (rows: readonly Row[]) => readonly NonNullable<Values[N]>[],
    matches: (row: Row, value: NonNullable<Values[N]>) => boolean,
  ): Rule<Row, Values> => ({
    name,
    look,
    passes: (row, chosen) => {
      const value = chosen[name] as NonNullable<Values[N]> | null;
      return value === null || matches(row, value);
    },
    choices: (rows) => valuesOf(rows).map((value) => ({ [name]: value }) as Partial<Values>),
  });

/** The rows the search box leaves; `search` is the row's key for matching. */
export function searched<Row extends { search: string }>(rows: readonly Row[], q: string): Row[] {
  const key = searchKey(q);
  return rows.filter((row) => row.search.includes(key));
}

/** The rows that pass every rule. */
export function pick<Row, Values>(
  rules: readonly Rule<Row, Values>[],
  rows: readonly Row[],
  chosen: Values,
): Row[] {
  return rows.filter((row) => rules.every((rule) => rule.passes(row, chosen)));
}

/** What is chosen without what these rows do not have. */
export function fitting<Row, Values, Chosen extends Values>(
  rules: readonly Rule<Row, Values>[],
  rows: readonly Row[],
  asked: Chosen,
): Chosen {
  const unknown = rules.filter(
    ({ name, choices }) => !choices(rows).some((choice) => choice[name] === asked[name]),
  );
  return { ...asked, ...Object.fromEntries(unknown.map(({ name }) => [name, null])) };
}

/** What a list calls its filters and their values. */
export type ChoiceWords<Values> = {
  /** Over a filter's choices; null: they name themselves. */
  title(name: keyof Values & string): string | null;
  /** What the value of a filter is called, in the panel and on its chip. */
  label(name: keyof Values & string, values: Partial<Values>): string;
  /** What a value's tile says, when that is not the value. */
  short?(value: string): string | undefined;
  /** What a screen reader hears of a value's tile, when what it shows is not enough. */
  spoken?(value: string): string | undefined;
};

/** The panel's groups. An option's number is `left`: what the list would have with it and the other
 * filters as they are. */
export function groupsOf<Row, Values>(
  drawn: readonly Rule<Row, Values>[],
  rows: readonly Row[],
  chosen: Values,
  left: (choice: Partial<Values>) => number,
  words: ChoiceWords<Values>,
): FilterGroup[] {
  return drawn.flatMap((rule): FilterGroup[] => {
    const { name, look } = rule;
    const choices = rule.choices(rows).map((choice) => ({
      value: String(choice[name]),
      label: words.label(name, choice),
      count: left(choice),
      current: chosen[name] === choice[name],
    }));
    // One row of a long list, or one tile, is no choice.
    if (look !== "options" && choices.length < 2) return [];
    const group = { key: name, label: words.title(name) };
    if (look === "list") {
      // A list shows only what leaves something, and what is chosen.
      const options = choices
        .filter(({ count, current }) => count > 0 || current)
        .map(({ value, label, count }) => ({ value, label, count: formatNumber(count) }));
      return [{ ...group, look, options }];
    }
    const options = choices.map(({ value, label, count }) => {
      const short = words.short?.(value);
      const spoken = words.spoken?.(value);
      return {
        value,
        label,
        ...(short !== undefined && { short }),
        ...(spoken !== undefined && { spoken }),
        count: formatNumber(count),
        empty: count === 0,
      };
    });
    return [{ ...group, look, options }];
  });
}

/** What is chosen, the search first: each with its words and the address without it. */
export function chipsOf<Row, Values>(
  rules: readonly Rule<Row, Values>[],
  chosen: Values & { q: string },
  label: ChoiceWords<Values>["label"],
  hrefOf: (change: Partial<Values & { q: string }>) => string,
): { key: string; label: string; href: string }[] {
  const without = (name: string, empty: "" | null) =>
    hrefOf({ [name]: empty } as Partial<Values & { q: string }>);
  const on = rules.filter(({ name }) => chosen[name] !== null);
  return [
    ...(chosen.q === "" ? [] : [{ key: "q", label: `"${chosen.q}"`, href: without("q", "") }]),
    ...on.map(({ name }) => ({
      key: name,
      label: label(name, chosen),
      href: without(name, null),
    })),
  ];
}
