// The filters of the leaders and the most titled (T197), one set for the players portal and the
// trophy cabinets: what of them is asked of the API, what fits a sport, and their drop-downs. Pure.
import type { CupName, Sport } from "./api/types";
import type { Drop } from "./drop";
import {
  CUP_CHOICE_LABEL,
  decadeText,
  NO_POSITION_LABEL,
  ORIGIN_LABEL,
  PLAYERS_NOW_LABEL,
  PLAYERS_ORIGIN_LABEL,
  PLAYERS_POSITION_LABEL,
  PLAYERS_TITLES_LABEL,
  PORTAL_WHEN,
  POSITION_LABEL,
  POSITIONS_BY_SPORT,
} from "./labels";
import {
  CUP_CHOICES,
  type CupChoice,
  ORIGINS,
  type OriginChoice,
  type PlayersFilters,
  type PositionChoice,
} from "./players/address";

export type LeaderFilters = Pick<PlayersFilters, "origin" | "position" | "when" | "cup" | "per">;

/** Their names in the address of a cabinet, whose shelves have filters of their own. */
export const LEADER_FILTER_NAMES = ["origin", "position", "when", "cup"] as const;

export const NO_LEADER_FILTERS: LeaderFilters = {
  origin: null,
  position: null,
  when: null,
  cup: null,
  per: "total",
};

function apiQuery(entries: [string, string | number | null][]): string {
  const query = new URLSearchParams(
    entries.flatMap(([name, value]) => (value === null ? [] : [[name, String(value)]])),
  ).toString();
  return query === "" ? "" : `?${query}`;
}

const who = ({ origin, position, when }: LeaderFilters): [string, string | number | null][] => [
  ["origin", origin],
  ["position", position],
  ["when", when],
];

/** "?origin=home&per=game", or "": what the leaders are asked with. */
export function leadersApiQuery(filters: LeaderFilters): string {
  return apiQuery([...who(filters), ["per", filters.per === "game" ? "game" : null]]);
}

/** The same for the most titled, who have a chosen title and no average. */
export function titlesApiQuery(filters: LeaderFilters): string {
  return apiQuery([...who(filters), ["cup", filters.cup]]);
}

/** The ids of what a filtered list keeps for the visit end in this; "" with nothing chosen. */
export function filtersKey(query: string): string {
  return query.replace("?", "|");
}

/** The title a drawn cup is chosen as: "other" takes the super cup in. */
export const cupChoiceOf = (cup: CupName): CupChoice => (cup === "super_cup" ? "other" : cup);

/** The titles a sport can be ranked by (volleyball has no international one). */
function cupsOf(cups: readonly CupName[]): CupChoice[] {
  return CUP_CHOICES.filter((choice) => cups.some((cup) => cupChoiceOf(cup) === choice));
}

/** What is chosen without what the sport does not have: a position of another branch, and, by an
 * answer, a decade nobody played in and a title nobody won. */
export function fittingLeaderFilters(
  sport: Sport,
  asked: LeaderFilters,
  known?: { decades: readonly number[]; cups?: readonly CupName[] },
): LeaderFilters {
  const positions: readonly string[] = [...POSITIONS_BY_SPORT[sport], "none"];
  const position =
    asked.position !== null && positions.includes(asked.position) ? asked.position : null;
  const when =
    typeof asked.when === "number" && known !== undefined && !known.decades.includes(asked.when)
      ? null
      : asked.when;
  const cup =
    asked.cup !== null && known?.cups !== undefined && !cupsOf(known.cups).includes(asked.cup)
      ? null
      : asked.cup;
  return { ...asked, position, when, cup };
}

/** Asks with what fits the sport; asks again when the answer shows the address named a decade or
 * a title the sport does not have. */
export async function askFitting<Answer>(
  sport: Sport,
  asked: LeaderFilters,
  ask: (filters: LeaderFilters) => Promise<Answer>,
  known: (answer: Answer) => { decades: readonly number[]; cups?: readonly CupName[] },
): Promise<{ filters: LeaderFilters; answer: Answer }> {
  const filters = fittingLeaderFilters(sport, asked);
  const answer = await ask(filters);
  const fitted = fittingLeaderFilters(sport, filters, known(answer));
  if (fitted.when === filters.when && fitted.cup === filters.cup) return { filters, answer };
  return { filters: fitted, answer: await ask(fitted) };
}

/** The names of the three filters of who is listed, on every list of players. */
export const WHO_TITLES = {
  origin: PLAYERS_ORIGIN_LABEL,
  position: PLAYERS_POSITION_LABEL,
  when: PORTAL_WHEN,
} as const;

/** What each of the three calls a chosen value. */
export const WHO_LABELS = {
  origin: (origin: OriginChoice): string => ORIGIN_LABEL[origin],
  position: (position: PositionChoice): string =>
    position === "none" ? NO_POSITION_LABEL : POSITION_LABEL[position],
  when: (when: "now" | number): string => (when === "now" ? PLAYERS_NOW_LABEL : decadeText(when)),
};

/** "שחקן בית או זר", "עמדה", "מתי". */
export function whoDrops(sport: Sport, decades: readonly number[]): Drop[] {
  const positions: PositionChoice[] = [...POSITIONS_BY_SPORT[sport], "none"];
  const { origin, position, when } = WHO_LABELS;
  return [
    {
      key: "origin",
      label: WHO_TITLES.origin,
      choices: ORIGINS.map((value) => ({ value, label: origin(value) })),
      filter: true,
    },
    {
      key: "position",
      label: WHO_TITLES.position,
      choices: positions.map((value) => ({ value, label: position(value) })),
      filter: true,
    },
    {
      key: "when",
      label: WHO_TITLES.when,
      choices: (["now", ...decades] as const).map((value) => ({
        value: String(value),
        label: when(value),
      })),
      filter: true,
    },
  ];
}

/** "תארים": the titles the most titled are ranked by. */
export function cupDrop(cups: readonly CupName[]): Drop {
  return {
    key: "cup",
    label: PLAYERS_TITLES_LABEL,
    choices: cupsOf(cups).map((value) => ({ value, label: CUP_CHOICE_LABEL[value] })),
    filter: true,
  };
}
