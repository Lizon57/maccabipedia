// The filters of the titles pages (T200, D225): which title and when, on the portal's "כמה מכל תואר" and
// on a cabinet's shelves. The names are the seasons page's. Pure.
import type { CupName, SportTitles } from "../api/types";
import type { Drop } from "../drop";
import { formatNumber } from "../format";
import {
  CUP_CHOICE_LABEL,
  DOUBLE_UP_LABEL,
  decadeText,
  PORTAL_WHEN,
  TITLE_FILTER_LABEL,
} from "../labels";
import { firstValue, type QueryParams, readDecade, readOneOf } from "../query";
import { decadeOf } from "../seasons/address";
import { isDouble } from "./double";

export const TITLE_CHOICES = ["plate", "state_cup", "international", "double"] as const;
export type TitleChoice = (typeof TITLE_CHOICES)[number];
export type TitlesFilters = { title: TitleChoice | null; decade: number | null };

export const NO_TITLES_FILTERS: TitlesFilters = { title: null, decade: null };
export const TITLES_FILTER_NAMES = ["title", "decade"] as const;

const LABEL: Readonly<Record<TitleChoice, string>> = {
  plate: CUP_CHOICE_LABEL.plate,
  state_cup: CUP_CHOICE_LABEL.state_cup,
  international: CUP_CHOICE_LABEL.international,
  double: DOUBLE_UP_LABEL,
};

/** What an address asks for; an unknown value is as if it was not there, never a 404. */
export function parseTitlesFilters(params: QueryParams): TitlesFilters {
  return {
    title: readOneOf(TITLE_CHOICES, firstValue(params, "title")),
    decade: readDecade(firstValue(params, "decade")),
  };
}

/** The decade a title's season began in: 1960 for "1966/67". */
const decadeOfWin = ({ label }: { label: string }): number => decadeOf(Number(label.slice(0, 4)));

/** The seasons of a double or more, by their titles' own years. */
function doubleSeasons(groups: SportTitles["groups"]): Set<string> {
  const cups = new Map<string, CupName[]>();
  for (const { cup, wins } of groups) {
    for (const { label } of wins) cups.set(label, [...(cups.get(label) ?? []), cup]);
  }
  return new Set([...cups].filter(([, won]) => isDouble(won)).map(([label]) => label));
}

/** A branch's titles that pass the filters, a competition with none left out. */
export function pickTitles(entry: SportTitles, { title, decade }: TitlesFilters): SportTitles {
  if (title === null && decade === null) return entry;
  const doubles = title === "double" ? doubleSeasons(entry.groups) : null;
  const inDecade = (win: { label: string }) => decade === null || decadeOfWin(win) === decade;
  const groups = entry.groups
    .filter(({ cup }) => title === null || title === "double" || cup === title)
    .map((group) => ({
      ...group,
      wins: group.wins.filter((win) => inDecade(win) && (doubles?.has(win.label) ?? true)),
    }))
    .filter(({ wins }) => wins.length > 0);
  return {
    ...entry,
    groups,
    count: groups.reduce((sum, { wins }) => sum + wins.length, 0),
    // a promotion is no title of any kind
    promotions: title === null ? entry.promotions.filter(inDecade) : [],
  };
}

const countOf = (entries: readonly SportTitles[], filters: TitlesFilters): number =>
  entries.reduce((sum, entry) => sum + pickTitles(entry, filters).count, 0);

/** What is chosen without what these branches never won. */
export function fittingTitles(
  entries: readonly SportTitles[],
  { title, decade }: TitlesFilters,
): TitlesFilters {
  return {
    title: countOf(entries, { title, decade: null }) > 0 ? title : null,
    decade: countOf(entries, { title: null, decade }) > 0 ? decade : null,
  };
}

/** "תואר" and "מתי", each value with the titles it would leave. */
export function titlesDrops(entries: readonly SportTitles[], chosen: TitlesFilters): Drop[] {
  const decades = new Set(
    entries.flatMap(({ groups }) => groups.flatMap(({ wins }) => wins.map(decadeOfWin))),
  );
  const choice = (value: string, label: string, count: number) => ({
    value,
    label,
    count: formatNumber(count),
    empty: count === 0,
  });
  return [
    {
      key: "title",
      label: TITLE_FILTER_LABEL,
      choices: TITLE_CHOICES.filter((title) => countOf(entries, { title, decade: null }) > 0).map(
        (title) => choice(title, LABEL[title], countOf(entries, { ...chosen, title })),
      ),
      filter: true,
    },
    {
      key: "decade",
      label: PORTAL_WHEN,
      choices: [...decades]
        .sort((a, b) => b - a)
        .map((decade) =>
          choice(String(decade), decadeText(decade), countOf(entries, { ...chosen, decade })),
        ),
      filter: true,
    },
  ];
}
