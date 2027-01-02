// "הסגל הנוכחי" (T44) as data: the wiki's hand-kept names by position, each with its photo, number,
// age, height and one icon. The age is counted here from the birth date, on the page's one "today".
import type { CurrentSquad, SquadMember } from "../api/types";
import type { Drop } from "../drop";
import { formatNumber } from "../format";
import { type HeightView, heightView } from "../height";
import {
  ageText,
  FILTER_SORT,
  gamesText,
  NO_POSITION_LABEL,
  ORIGIN_LABEL,
  PLAYERS_ORIGIN_LABEL,
  POSITION_LABEL,
  POSITIONS_BY_SPORT,
  SQUAD_SORT_LABELS,
} from "../labels";
import type { IconKind } from "../legend";
import type { PlayerPhoto } from "../player/photo";
import { photoOf } from "../player/photos";
import { coachHref, links, paths } from "../routes";
import { ageOn } from "../today";
import { ORIGINS, type PlayersFilters, SQUAD_SORTS } from "./address";

export type SquadCardModel = {
  key: string;
  name: string;
  /** Null: no page (no official game): the card is not a link. */
  href: string | null;
  /** Null: unknown, so no badge. */
  number: string | null;
  /** Null: we hold none, and a silhouette is drawn. */
  photo: PlayerPhoto | null;
  age: string | null;
  /** "1.80", read left to right, and its unit. */
  height: HeightView | null;
  /** "463 משחקים" in the height's place, when they order the cards; else null. */
  games: string | null;
  icon: IconKind | null;
};

export type SquadModel = {
  season: string;
  coach: { name: string; href: string | null } | null;
  /** The icons on screen, in the legend's order. */
  icons: IconKind[];
  /** None: the filter left no card. */
  groups: { key: string; title: string; cards: SquadCardModel[] }[];
  /** "שחקן בית או זר" and the order. */
  drops: Drop[];
  /** The address with the filter let go of. */
  clearHref: string;
};

export type SquadChoice = Pick<PlayersFilters, "origin" | "squadSort">;

function cardOf(member: SquadMember, at: number, today: string, byGames: boolean): SquadCardModel {
  const age = member.birth_date === null ? null : ageOn(member.birth_date, today);
  return {
    key: member.player_id === null ? `${at}.${member.name}` : String(member.player_id),
    name: member.name,
    href: member.player_id === null ? null : links.player(member.player_id),
    number: member.number === null ? null : String(member.number),
    photo: member.player_id === null ? null : photoOf(member.player_id),
    age: age === null ? null : ageText(age),
    height: byGames ? null : heightView(member.height_cm),
    games: byGames ? gamesText(member.games) : null,
    // One icon a card, the same flag the filter goes by.
    icon: member.origin,
  };
}

/** The two drop-downs. */
function dropsOf(squad: CurrentSquad): Drop[] {
  const origins = ORIGINS.map((origin) => {
    const count = squad.players.filter((member) => member.origin === origin).length;
    return {
      value: origin,
      label: ORIGIN_LABEL[origin],
      count: formatNumber(count),
      empty: count === 0,
    };
  });
  return [
    {
      key: "origin",
      label: PLAYERS_ORIGIN_LABEL,
      choices: origins,
      filter: true,
    },
    {
      key: "sort",
      label: FILTER_SORT,
      choices: SQUAD_SORTS.map((squadSort) => ({
        value: squadSort === "position" ? "" : squadSort,
        label: SQUAD_SORT_LABELS[squadSort],
      })),
    },
  ];
}

export function squadModel(
  squad: CurrentSquad,
  today: string,
  { origin, squadSort }: SquadChoice = { origin: null, squadSort: "position" },
): SquadModel {
  const byGames = squadSort === "games";
  const members = squad.players
    .map((member, at) => ({ member, at }))
    .filter(({ member }) => origin === null || member.origin === origin);
  // The sort is stable: ties stay by number, then the template's order.
  if (byGames) members.sort((a, b) => b.member.games - a.member.games);
  const cards = members.map(({ member, at }) => ({
    position: member.position,
    card: cardOf(member, at, today, byGames),
  }));
  const groups = [...POSITIONS_BY_SPORT[squad.sport], null].map((position) => ({
    key: position ?? "none",
    title: position === null ? NO_POSITION_LABEL : POSITION_LABEL[position],
    cards: cards.filter((entry) => entry.position === position).map((entry) => entry.card),
  }));
  const present = new Set(cards.map((entry) => entry.card.icon));
  return {
    drops: dropsOf(squad),
    clearHref: paths.players({ sport: squad.sport, squadSort }),
    season: squad.season.label,
    coach: squad.coach === null ? null : { name: squad.coach.name, href: coachHref(squad.coach) },
    icons: (["home", "naturalized", "foreign"] as const).filter((icon) => present.has(icon)),
    groups: groups.filter((group) => group.cards.length > 0),
  };
}
