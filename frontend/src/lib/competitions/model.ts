// What the competitions list draws (T134), from the three branches' lists: the banner, and the
// open branch's tiles in two groups, local and international. No filters. Pure.
import type { CompetitionList, CompetitionRow, SeasonRef, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { formatNumber } from "../format";
import { gamesWord, noResultText, tileWinsWord, wonWord } from "../labels";
import { tileLook } from "../page-features";
import { SPORTS } from "../params";
import { links, paths } from "../routes";
import { latestSquadBand } from "../season/squad-photo";
import { dotted, type TileLook, type TileModel, type TileNumber, type Words } from "../tile";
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

export function competitionsModel(
  sport: Sport,
  lists: CompetitionLists,
  look: TileLook = tileLook("competitions"),
): CompetitionsModel {
  const rows = lists[sport].competitions;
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
      SPORTS.map((branch) => [branch, paths.competitions({ sport: branch })]),
    ) as Record<Sport, string>,
    look,
    cups: look === "poster" ? rows.map((row) => row.cup) : [],
    groups,
  };
}
