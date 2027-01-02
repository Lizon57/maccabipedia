// What the seasons portal draws (T09), from the three branches' season lists.
import type { CupName, SeasonSummary, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import type { Drop } from "../drop";
import { formatNumber } from "../format";
import {
  cupName,
  DOUBLE_UP_LABEL,
  decadeTitlesText,
  FILTER_SORT,
  inGamesText,
  LEAGUE_CHAMPION,
  NO_GAMES_LISTED,
  SEASONS_ALL_YEARS,
  SEASONS_ANY_TITLE,
  SEASONS_LIST_TITLE,
  SEASONS_SORT_LABEL,
  SPORT_LABEL,
  seasonsCountText,
  squadPhotosText,
  TITLE_CHOICE_LABEL,
  TITLE_LABEL,
  winsText,
} from "../labels";
import { SPORTS } from "../params";
import { type ResultPart, resultParts } from "../result-parts";
import { links, paths } from "../routes";
import { hasSquadPhoto, squadBand, squadCard } from "../season/squad-photo";
import { leagueStageText } from "../season/stage";
import { isDouble } from "../titles/double";
import { ANY_TITLE, DOUBLE_TITLE, decadeOf, NO_TITLE, type SeasonsAddress } from "./address";

/** The seasons of each branch, oldest first, as the API lists them. */
export type SeasonLists = Readonly<Record<Sport, readonly SeasonSummary[]>>;

export type SeasonCardModel = {
  key: string;
  label: string;
  /** Null while season pages are not built. */
  href: string | null;
  photo: { src: string; srcSet: string } | null;
  /** "23/24", written large where there is no photo. */
  short: string;
  cups: { name: string; cup: CupName }[];
  /** The bar's parts, as wide as their games; `unknown` is its empty track. */
  parts: ResultPart[];
  unknown: number;
  /** "34 ניצחונות", "9 תיקו", "12 הפסדים"; one text when no game is listed. */
  record: string[];
  /** "אלופת המדינה", "מקום 3 בליגה", "עליית ליגה"; null when unknown. */
  place: string | null;
};

export type SeasonsModel = {
  sport: Sport;
  slides: BannerSlide[];
  branchHrefs: Readonly<Record<Sport, string>>;
  /** "104 עונות · 53 תמונות קבוצתיות". */
  count: string;
  /** "כל העונות", "עם תואר" and each title, with how many seasons; none for a branch with no title. */
  titles: {
    key: string;
    label: string;
    cup: CupName | null;
    count: string;
    href: string;
    current: boolean;
  }[];
  /** The decades that have seasons to show, each with its titles; with a title chosen, "כל השנים"
   * first and each with its seasons. */
  decades: { key: string; label: string; text: string; href: string; current: boolean }[];
  /** The order of the list. */
  order: Drop;
  /** "כדורגל, אליפות המדינה, כל השנים: 26 עונות", for a screen reader. It names the choice, because most
   * decades have 10 seasons and a text that stays the same is not read out. */
  found: string;
  cards: SeasonCardModel[];
  /** The cups the page draws: every title of the branch. */
  drawings: CupName[];
  /** The cups of the seasons shown, in the site's order, and what each means. */
  cups: { cup: CupName; name: string }[];
  /** A draw is on screen: its colour needs a word. */
  draws: boolean;
  /** A game with no known result is on screen: the same. */
  unknown: boolean;
};

const CUPS: readonly CupName[] = ["plate", "state_cup", "super_cup", "international", "other"];

const ORDER: Drop = {
  key: "sort",
  label: FILTER_SORT,
  choices: [
    { value: "", label: SEASONS_SORT_LABEL.new },
    { value: "old", label: SEASONS_SORT_LABEL.old },
  ],
};

const decadesOf = (seasons: readonly SeasonSummary[]): number[] =>
  [...new Set(seasons.map((each) => decadeOf(each.season.start_year)))].sort((a, b) => b - a);

/** "אליפות המדינה, גביע הטוטו ואלוף האלופים". */
function listed(names: readonly string[]): string {
  const last = names.at(-1) ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} ו${last}`;
}

/** A branch's slide: its newest season that has a squad photo and games. */
function slideOf(sport: Sport, seasons: readonly SeasonSummary[]): BannerSlide | null {
  const played = seasons.filter((each) => each.record.games > 0);
  const chosen = played.findLast((each) => hasSquadPhoto(sport, each.season.slug)) ?? played.at(-1);
  if (chosen === undefined) return null;
  const { season, record, titles } = chosen;
  const won = titles.length > 0 ? `${listed(titles.map((title) => title.name))}. ` : "";
  return {
    key: `${sport}-${season.slug}`,
    title: `${SPORT_LABEL[sport]} ${season.label}`,
    text: `${won}${winsText(record.wins)} ${inGamesText(record.games)}.`,
    button: `לעונת ${season.label}`,
    href: paths.season(sport, season.slug),
    photo: squadBand(sport, season.slug),
    credit: null,
  };
}

function placeOf({ titles, league_stage, promoted }: SeasonSummary): string | null {
  if (titles.some((title) => title.cup === "plate")) return LEAGUE_CHAMPION;
  if (promoted) return TITLE_LABEL.promotion;
  return league_stage === null ? null : leagueStageText(league_stage);
}

function cardOf(sport: Sport, summary: SeasonSummary): SeasonCardModel {
  const { season, record } = summary;
  const { parts, words } = resultParts(record);
  return {
    key: season.slug,
    label: season.label,
    href: links.season(sport, season.slug),
    photo: squadCard(sport, season.slug),
    // "1937" stays whole
    short: season.label.length > 5 ? season.label.slice(2) : season.label,
    cups: summary.titles,
    parts,
    unknown: record.no_result,
    record: record.games === 0 ? [NO_GAMES_LISTED] : words,
    place: placeOf(summary),
  };
}

/** The titles of a branch, a season each once: the championship, the State Cup, then the most won. */
function titleCounts(seasons: readonly SeasonSummary[]) {
  const counts = new Map<string, { name: string; cup: CupName; count: number }>();
  for (const { titles } of seasons) {
    for (const [name, cup] of new Map(titles.map((title) => [title.name, title.cup]))) {
      const { count } = counts.get(name) ?? { count: 0 };
      counts.set(name, { name, cup, count: count + 1 });
    }
  }
  const rank = (cup: CupName) => ["state_cup", "plate"].indexOf(cup);
  return [...counts.values()].sort(
    (a, b) => rank(b.cup) - rank(a.cup) || b.count - a.count || a.name.localeCompare(b.name, "he"),
  );
}

/** A double or more, by the titles' own years: the page 1966/68 holds a league title and the cup of
 * 1966/67, which are no double. */
function hasDouble({ titles }: SeasonSummary): boolean {
  const years = new Set(titles.map(({ edition }) => edition));
  return [...years].some((year) =>
    isDouble(titles.filter(({ edition }) => edition === year).map(({ cup }) => cup)),
  );
}

function hasTitle(season: SeasonSummary, title: string): boolean {
  const { titles } = season;
  if (title === ANY_TITLE) return titles.length > 0;
  if (title === NO_TITLE) return titles.length === 0;
  if (title === DOUBLE_TITLE) return hasDouble(season);
  return titles.some(({ name }) => name === title);
}

/** What the titles that are no competition are called. */
const TITLE_WORDS: Readonly<Record<string, string>> = {
  [ANY_TITLE]: SEASONS_ANY_TITLE,
  [DOUBLE_TITLE]: DOUBLE_UP_LABEL,
  [NO_TITLE]: TITLE_CHOICE_LABEL.none,
};

/** The asked title for a branch: a title it never won gives way to any title, an unknown one to none. */
function titleFor(asked: string | null, seasons: readonly SeasonSummary[], known: boolean) {
  if (asked === null || !seasons.some((each) => hasTitle(each, ANY_TITLE))) return null;
  if (seasons.some((each) => hasTitle(each, asked))) return asked;
  return known ? ANY_TITLE : null;
}

export function seasonsModel(address: SeasonsAddress, lists: SeasonLists): SeasonsModel {
  const sport = address.sport ?? "football";
  const seasons = lists[sport];
  const sort = address.sort ?? null;
  const asked = address.decade ?? null;
  const title = titleFor(address.title ?? null, seasons, false);
  const found = title === null ? seasons : seasons.filter((each) => hasTitle(each, title));
  // The row and the cards go one way, so the decade open at first is the one the list starts with.
  const decades = sort === null ? decadesOf(found) : decadesOf(found).toReversed();
  // With no title, a decade is always open; with one, every year is.
  const byDefault = title === null ? (decades[0] ?? null) : null;
  const open = asked !== null && decades.includes(asked) ? asked : byDefault;
  const of = (decade: number) =>
    found.filter((each) => decadeOf(each.season.start_year) === decade);
  const shown = open === null ? found : of(open);
  const chosen = title === null ? null : (TITLE_WORDS[title] ?? title);
  const foundIn = [SPORT_LABEL[sport], chosen, open ?? SEASONS_ALL_YEARS]
    .filter((each) => each !== null)
    .join(", ");
  // Newest first; two labels of one year ("1955", "1955/56") keep the API's order, turned round.
  const cards = (sort === null ? shown.toReversed() : shown).map((each) => cardOf(sport, each));
  const photos = seasons.filter((each) => squadCard(sport, each.season.slug) !== null).length;
  const drawn = new Set(cards.flatMap((card) => card.cups.map(({ cup }) => cup)));
  const titles = titleCounts(seasons);
  const countOf = (value: string) => seasons.filter((each) => hasTitle(each, value)).length;
  const titled = countOf(ANY_TITLE);
  const overall = [DOUBLE_TITLE, NO_TITLE].filter((value) => countOf(value) > 0);
  // A title opens every year; without one the reader stays in the open decade.
  const titleOf = (value: string | null, label: string, cup: CupName | null, count: number) => ({
    key: value ?? "all",
    label,
    cup,
    count: formatNumber(count),
    href: paths.sportsSeasons({ sport, title: value, decade: value === null ? asked : null, sort }),
    current: value === title,
  });
  const decadeOption = (decade: number | null, label: string, text: string) => ({
    key: label,
    label,
    text,
    href: paths.sportsSeasons({ sport, title, decade: decade === byDefault ? null : decade, sort }),
    current: decade === open,
  });
  return {
    sport,
    // The open branch's slide comes first.
    slides: [sport, ...SPORTS.filter((branch) => branch !== sport)].flatMap(
      (branch) => slideOf(branch, lists[branch]) ?? [],
    ),
    // The chosen title and decade go along to a branch that has them.
    branchHrefs: Object.fromEntries(
      SPORTS.map((branch) => {
        const kept = titleFor(title, lists[branch], true);
        const has = lists[branch].filter((each) => kept === null || hasTitle(each, kept));
        const decade = asked !== null && decadesOf(has).includes(asked) ? asked : null;
        return [branch, paths.sportsSeasons({ sport: branch, title: kept, decade, sort })];
      }),
    ) as Record<Sport, string>,
    count: [
      seasonsCountText(seasons.length),
      ...(photos > 0 ? [squadPhotosText(photos)] : []),
    ].join(" · "),
    titles:
      titled === 0
        ? []
        : [
            titleOf(null, SEASONS_LIST_TITLE, null, seasons.length),
            titleOf(ANY_TITLE, SEASONS_ANY_TITLE, null, titled),
            ...titles.map(({ name, cup, count }) => titleOf(name, name, cup, count)),
            ...overall.map((value) =>
              titleOf(value, TITLE_WORDS[value] ?? value, null, countOf(value)),
            ),
          ],
    decades: [
      ...(title === null
        ? []
        : [decadeOption(null, SEASONS_ALL_YEARS, seasonsCountText(found.length))]),
      ...decades.map((decade) => {
        const own = of(decade);
        const text =
          title === null
            ? decadeTitlesText(own.reduce((sum, each) => sum + each.titles.length, 0))
            : seasonsCountText(own.length);
        return decadeOption(decade, String(decade), text);
      }),
    ],
    order: ORDER,
    found: `${foundIn}: ${seasonsCountText(cards.length)}`,
    cards,
    drawings: CUPS.filter((cup) => titles.some((each) => each.cup === cup)),
    cups: CUPS.filter((cup) => drawn.has(cup)).map((cup) => ({ cup, name: cupName(sport, cup) })),
    draws: cards.some((card) => card.parts.some((part) => part.key === "draw")),
    unknown: cards.some((card) => card.unknown > 0),
  };
}
