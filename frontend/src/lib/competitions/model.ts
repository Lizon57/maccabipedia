// What the competitions list draws (T134), from the three branches' lists: the banner, and the
// open branch's cards in two groups, local and international. No filters. Pure.
import type { CompetitionList, CompetitionRow, SeasonRef, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { formatNumber } from "../format";
import { gamesWord, seasonsCountText } from "../labels";
import { SPORTS } from "../params";
import { resultParts } from "../result-parts";
import { links, paths } from "../routes";
import { latestSquadBand } from "../season/squad-photo";
import type { Years } from "../years";
import {
  bannerButton,
  bannerTitle,
  cardRunnerUpText,
  cardWonText,
  competitionsCountText,
  GROUP_TITLES,
  mostPlayedText,
  mostWonText,
} from "./words";

export type CompetitionLists = Readonly<Record<Sport, CompetitionList>>;

export type CompetitionCard = {
  id: number;
  name: string;
  href: string | null;
  place: string;
  details: null;
  years: Years;
  games: string;
  gamesWord: string;
  parts: ReturnType<typeof resultParts>["parts"];
  unknown: number;
  record: string[];
  honours?: { cup: CompetitionRow["cup"] | null; won: string | null; rest: string | null };
};

export type CompetitionGroup = {
  id: keyof typeof GROUP_TITLES;
  title: string;
  note: string;
  cards: CompetitionCard[];
};

export type CompetitionsModel = {
  sport: Sport;
  slides: BannerSlide[];
  branchHrefs: Readonly<Record<Sport, string>>;
  /** The cups the cards draw. */
  cups: CompetitionRow["cup"][];
  /** Local, then international; one with no competition is left out. */
  groups: CompetitionGroup[];
};

/** The first and last season, as the page's hero has them: a year alone would name one that has not
 * come for a season still played. */
function seasonsSpan(first: SeasonRef, last: SeasonRef): Years {
  return { text: first.id === last.id ? last.label : `${first.label}–${last.label}`, ltr: true };
}

function cardOf(sport: Sport, row: CompetitionRow): CompetitionCard {
  const { parts, words } = resultParts(row.record);
  const card: CompetitionCard = {
    id: row.id,
    name: row.name,
    href: links.competition(sport, row.id),
    place: seasonsCountText(row.seasons_count),
    details: null,
    years: seasonsSpan(row.first_season, row.last_season),
    games: formatNumber(row.record.games),
    gamesWord: gamesWord(row.record.games),
    parts,
    unknown: row.record.no_result,
    record: words,
  };
  if (row.won === 0 && row.runner_up === 0) return card;
  return {
    ...card,
    honours: {
      cup: row.won > 0 ? row.cup : null,
      won: row.won > 0 ? cardWonText(row.won) : null,
      rest: row.runner_up > 0 ? cardRunnerUpText(row.runner_up) : null,
    },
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

export function competitionsModel(sport: Sport, lists: CompetitionLists): CompetitionsModel {
  const rows = lists[sport].competitions;
  const groups = (["local", "international"] as const).flatMap((id): CompetitionGroup[] => {
    const own = rows.filter((row) => row.international === (id === "international"));
    if (own.length === 0) return [];
    return [
      {
        id,
        title: GROUP_TITLES[id],
        note: competitionsCountText(own.length),
        cards: own.map((row) => cardOf(sport, row)),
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
    cups: rows.filter((row) => row.won > 0).map((row) => row.cup),
    groups,
  };
}
