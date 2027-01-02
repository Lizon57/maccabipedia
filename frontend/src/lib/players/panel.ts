// The filters of "כל השחקנים" as a table of rules over the shared join (T197), and what the shared
// filter panel is given of them (T145). Pure.
import type { CupName, PlayerRow, Sport } from "../api/types";
import {
  GAMES_CHIP_LABEL,
  GAMES_CHOICE_LABEL,
  HAS_CHOICE_LABEL,
  PLAYERS_GAMES_LABEL,
  PLAYERS_HAS_LABEL,
  PLAYERS_NOW_LABEL,
  PLAYERS_NOW_TILE,
  PLAYERS_SEARCH_LABEL,
  PLAYERS_TITLES_LABEL,
  POSITIONS_BY_SPORT,
  playersShowText,
  TITLE_CHOICE_LABEL,
} from "../labels";
import { cupChoiceOf, WHO_LABELS, WHO_TITLES } from "../player-filters";
import {
  type ChoiceWords,
  chipsOf,
  fitting,
  groupsOf,
  pick,
  type Rule,
  rulesFor,
  searched,
} from "../portal/choose";
import type { FilterPanelModel } from "../portal/filter-panel";
import { paths } from "../routes";
import {
  type CupChoice,
  GAMES_CHOICES,
  type GamesChoice,
  HAS_CHOICES,
  ORIGINS,
  type PlayersFilters,
  type PositionChoice,
  playersFields,
  SHOWN_STEP,
  TITLE_CHOICES,
  type TitleChoice,
} from "./address";

type Choices = Pick<PlayersFilters, "origin" | "position" | "when" | "title" | "games" | "has">;

const playerRule = rulesFor<PlayerRow, Choices>();

const positionsOf = (sport: Sport): PositionChoice[] => [...POSITIONS_BY_SPORT[sport], "none"];

/** The current squad when somebody is in it, then the decades somebody played in, newest first. */
function timesOf(rows: readonly PlayerRow[]): ("now" | number)[] {
  const decades = [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);
  return rows.some((row) => row.in_squad) ? ["now", ...decades] : decades;
}

const won = (cup: CupName) => (row: PlayerRow) => row.cups.some((each) => each.cup === cup);

const TITLE_OF: Record<TitleChoice, (row: PlayerRow) => boolean> = {
  plate: won("plate"),
  state_cup: won("state_cup"),
  international: won("international"),
  ten: (row) => row.titles >= 10,
  none: (row) => row.titles === 0,
};

/** A cup is offered where somebody of the branch won it (volleyball has no international one). */
const titlesOf = (rows: readonly PlayerRow[]): TitleChoice[] =>
  TITLE_CHOICES.filter(
    (title) => title === "ten" || title === "none" || rows.some(TITLE_OF[title]),
  );

const GAMES_OF: Record<GamesChoice, (games: number) => boolean> = {
  "1": (games) => games === 1,
  "2-49": (games) => games >= 2 && games <= 49,
  "50-99": (games) => games >= 50 && games <= 99,
  "100": (games) => games >= 100,
};

/** A branch's filters, in the order they are drawn: those that stand open, four at most, then those
 * under "עוד סינונים". */
function rulesOf(sport: Sport) {
  const open: Rule<PlayerRow, Choices>[] = [
    playerRule(
      "origin",
      "options",
      () => ORIGINS,
      (row, origin) => row.origin === origin,
    ),
    playerRule(
      "position",
      "options",
      () => positionsOf(sport),
      (row, position) => (row.position ?? "none") === position,
    ),
    playerRule("when", "tiles", timesOf, (row, when) =>
      when === "now" ? row.in_squad : row.decades.includes(when),
    ),
    playerRule("title", "options", titlesOf, (row, title) => TITLE_OF[title](row)),
  ];
  const more: Rule<PlayerRow, Choices>[] = [
    playerRule(
      "games",
      "options",
      () => GAMES_CHOICES,
      (row, games) => GAMES_OF[games](row.games),
    ),
    playerRule(
      "has",
      "options",
      () => HAS_CHOICES,
      (row, has) => row.on_site.includes(has),
    ),
  ];
  return { open, more, all: [...open, ...more] };
}

export const playerRules = (sport: Sport): Rule<PlayerRow, Choices>[] => rulesOf(sport).all;

const TITLES: Record<keyof Choices, string> = {
  ...WHO_TITLES,
  title: PLAYERS_TITLES_LABEL,
  games: PLAYERS_GAMES_LABEL,
  has: PLAYERS_HAS_LABEL,
};

/** What each filter calls a chosen value. */
const LABELS: { [N in keyof Choices]: (value: NonNullable<Choices[N]>) => string } = {
  ...WHO_LABELS,
  title: (title) => TITLE_CHOICE_LABEL[title],
  games: (games) => GAMES_CHOICE_LABEL[games],
  has: (has) => HAS_CHOICE_LABEL[has],
};

const WORDS: ChoiceWords<Choices> = {
  title: (name) => TITLES[name],
  label: (name, values) => {
    // A name and its value belong together, which TypeScript cannot follow through the table.
    const label = LABELS[name] as (value: unknown) => string;
    const value = values[name];
    return value === null || value === undefined ? "" : label(value);
  },
  short: (value) => (value === "now" ? PLAYERS_NOW_TILE : undefined),
  spoken: (value) => (value === "now" ? PLAYERS_NOW_LABEL : undefined),
};

/** The filters without what the branch does not have. */
export function fittingFilters(asked: PlayersFilters, rows: readonly PlayerRow[]): PlayersFilters {
  return fitting(playerRules(asked.sport), rows, asked);
}

/** The filters a move to a branch keeps: those the branch has, and only while they leave someone.
 * `rows`: the branch's players. */
export function keptOn(
  filters: PlayersFilters,
  sport: Sport,
  rows: readonly PlayerRow[],
): PlayersFilters {
  const rules = playerRules(sport);
  const wonBy = (cup: CupChoice) => (row: PlayerRow) =>
    row.cups.some((each) => cupChoiceOf(each.cup) === cup);
  const cup = filters.cup !== null && rows.some(wonBy(filters.cup)) ? filters.cup : null;
  const kept = fitting(rules, rows, { ...filters, sport, cup });
  const among = cup === null ? rows : rows.filter(wonBy(cup));
  if (pick(rules, among, kept).length > 0) return kept;
  const none = { origin: null, position: null, when: null, title: null, games: null, has: null };
  return { ...kept, ...none, cup: null };
}

/** What is chosen, the search first: each with its words and the address without it. */
export function playersChips(filters: PlayersFilters) {
  // A number of games says nothing by itself: a chip has the words too.
  const label: ChoiceWords<Choices>["label"] = (name, values) =>
    name === "games" && values.games != null
      ? GAMES_CHIP_LABEL[values.games]
      : WORDS.label(name, values);
  return chipsOf(playerRules(filters.sport), filters, label, (change) =>
    paths.players({ ...filters, ...change, show: SHOWN_STEP }),
  );
}

export function playersPanel(
  rows: readonly PlayerRow[],
  filters: PlayersFilters,
  found: number,
): FilterPanelModel {
  const { sport, sort, q } = filters;
  const { open, more, all } = rulesOf(sport);
  const named = searched(rows, q);
  const on = playersChips(filters).filter(({ key }) => key !== "q").length;
  const groups = (drawn: Rule<PlayerRow, Choices>[]) =>
    groupsOf(
      drawn,
      rows,
      filters,
      (choice) => pick(all, named, { ...filters, ...choice }).length,
      WORDS,
    );
  return {
    path: paths.players(),
    fields: playersFields(filters),
    searchLabel: PLAYERS_SEARCH_LABEL,
    groups: groups(open),
    more: groups(more),
    on,
    clearHref: on === 0 && q === "" ? null : paths.players({ sport, tab: "all", sort }),
    done: playersShowText(found),
  };
}
