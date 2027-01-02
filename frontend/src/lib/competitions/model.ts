// What the competitions list draws (T134), from the three branches' lists: the banner, and the
// open branch's tiles in two groups, local and international, by kind and order (T200). Pure.
import type { CompetitionList, CompetitionRow, SeasonRef, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import type { Drop } from "../drop";
import { formatNumber } from "../format";
import {
  FILTER_SORT,
  gamesWord,
  noResultText,
  PORTAL_KIND,
  PORTAL_KIND_LABEL,
  PORTAL_SORT_LABEL,
  tileWinsWord,
  wonWord,
} from "../labels";
import { tileLook } from "../page-features";
import { SPORTS } from "../params";
import { type FilterValue, KINDS } from "../portal/filters";
import { links, paths } from "../routes";
import { latestSquadBand } from "../season/squad-photo";
import { dotted, type TileLook, type TileModel, type TileNumber, type Words } from "../tile";
import type { CompetitionsAddress } from "./address";
import {
  bannerButton,
  bannerTitle,
  cardRunnerUpText,
  competitionsCountText,
  GROUP_TITLES,
  lastWonText,
  mostPlayedText,
  mostWonText,
  neverWonText,
  runnerUpWord,
  SORT_WON_LABEL,
  seasonsWord,
} from "./words";

export type CompetitionLists = Readonly<Record<Sport, CompetitionList>>;

/** A competition's tile, and the cup its poster draws. */
export type CompetitionTile = TileModel & { cup: CompetitionRow["cup"]; won: boolean };

export type CompetitionGroup = {
  id: keyof typeof GROUP_TITLES;
  title: string;
  note: string;
  tiles: CompetitionTile[];
};

export type CompetitionsModel = {
  sport: Sport;
  slides: BannerSlide[];
  branchHrefs: Readonly<Record<Sport, string>>;
  look: TileLook;
  /** The cups the posters draw; the scoreboard draws none. */
  cups: CompetitionRow["cup"][];
  /** The kind and the order. */
  drops: Drop[];
  /** Local, then international; one with no competition is left out. */
  groups: CompetitionGroup[];
};

/** The first and last season, as the page's hero has them: a year alone would name one that has not
 * come for a season still played. */
function seasonsSpan(first: SeasonRef, last: SeasonRef): string {
  return first.id === last.id ? last.label : `${first.label}–${last.label}`;
}

const number = (count: number, word: string): TileNumber => ({ value: formatNumber(count), word });

/** The last title; with none, how long we have been at it. */
function lastTitle({ last_won, seasons_count }: CompetitionRow): Words {
  return last_won === null ? [neverWonText(seasons_count)] : lastWonText(last_won.label);
}

function tileOf(sport: Sport, row: CompetitionRow, look: TileLook): CompetitionTile {
  const { won, runner_up, seasons_count, record } = row;
  const tile = {
    id: row.id,
    name: row.name,
    href: links.competition(sport, row.id),
    badges: [],
    cup: row.cup,
    won: won > 0,
  };
  if (look === "poster") {
    return {
      ...tile,
      line: lastTitle(row),
      numbers: [
        won > 0 ? number(won, wonWord(won)) : number(record.games, gamesWord(record.games)),
      ],
      fact: null,
    };
  }
  return {
    ...tile,
    line: dotted([
      [{ ltr: seasonsSpan(row.first_season, row.last_season) }],
      ...(record.no_result === 0 ? [] : [[noResultText(record.no_result)]]),
    ]),
    numbers:
      won > 0
        ? [
            number(won, wonWord(won)),
            number(runner_up, runnerUpWord(runner_up)),
            number(seasons_count, seasonsWord(seasons_count)),
          ]
        : [
            number(record.wins, tileWinsWord(record.wins)),
            number(record.games, gamesWord(record.games)),
          ],
    // Never won: its second places are in no box, so they are said here.
    fact:
      won === 0 && runner_up > 0
        ? dotted([lastTitle(row), [cardRunnerUpText(runner_up)]])
        : lastTitle(row),
  };
}

/** The branch's slide: its most won competition, else its most played (the list's first). */
function slideOf(sport: Sport, rows: readonly CompetitionRow[]): BannerSlide[] {
  const [first] = rows;
  if (first === undefined) return [];
  const best = rows.reduce((most, row) => (row.won > most.won ? row : most), first);
  return [
    {
      key: sport,
      title: bannerTitle(rows.length, sport),
      text:
        best.won > 0
          ? mostWonText(best.name, best.won, best.cup === "plate", best.seasons_count)
          : mostPlayedText(best.name, best.record.games),
      button: bannerButton(sport),
      href: `${paths.competitions({ sport })}#results`,
      photo: latestSquadBand(sport),
      credit: null,
    },
  ];
}

type Kind = FilterValue<"kind">;
/** "גביעים" takes the super cup and the Toto cup too, as on the portals. */
const kindOf = ({ kind }: CompetitionRow): Kind =>
  kind === "cup" || kind === "other" ? "cups" : kind;

/** The kinds a branch has, each with how many; one kind alone is no choice. */
function dropsOf(rows: readonly CompetitionRow[]): Drop[] {
  const kinds = KINDS.filter((kind) => rows.some((row) => kindOf(row) === kind));
  const order: Drop = {
    key: "sort",
    label: FILTER_SORT,
    choices: [
      { value: "", label: PORTAL_SORT_LABEL.games },
      { value: "won", label: SORT_WON_LABEL },
    ],
  };
  if (kinds.length < 2) return [order];
  const choices = kinds.map((value) => ({
    value,
    label: PORTAL_KIND_LABEL[value],
    count: formatNumber(rows.filter((row) => kindOf(row) === value).length),
  }));
  return [{ key: "kind", label: PORTAL_KIND, choices, filter: true }, order];
}

export function competitionsModel(
  asked: CompetitionsAddress & { sport: Sport },
  lists: CompetitionLists,
  look: TileLook = tileLook("competitions"),
): CompetitionsModel {
  const { sport, sort = null } = asked;
  const all = lists[sport].competitions;
  /** The asked kind, where a branch has it. */
  const kindIn = (branch: Sport): Kind | null =>
    lists[branch].competitions.some((row) => kindOf(row) === asked.kind)
      ? (asked.kind ?? null)
      : null;
  const kind = kindIn(sport);
  const left = all.filter((row) => kind === null || kindOf(row) === kind);
  // of one number of titles, the most played is still first
  const rows = sort === "won" ? left.toSorted((a, b) => b.won - a.won) : left;
  const groups = (["local", "international"] as const).flatMap((id): CompetitionGroup[] => {
    const own = rows.filter((row) => row.international === (id === "international"));
    if (own.length === 0) return [];
    return [
      {
        id,
        title: GROUP_TITLES[id],
        note: competitionsCountText(own.length),
        tiles: own.map((row) => tileOf(sport, row, look)),
      },
    ];
  });
  return {
    sport,
    // The open branch's slide comes first.
    slides: [sport, ...SPORTS.filter((branch) => branch !== sport)].flatMap((branch) =>
      slideOf(branch, lists[branch].competitions),
    ),
    branchHrefs: Object.fromEntries(
      SPORTS.map((branch) => [
        branch,
        paths.competitions({ sport: branch, kind: kindIn(branch), sort }),
      ]),
    ) as Record<Sport, string>,
    look,
    drops: dropsOf(all),
    cups: look === "poster" ? rows.map((row) => row.cup) : [],
    groups,
  };
}
