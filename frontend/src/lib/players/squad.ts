// "הסגל הנוכחי" (T44) as data: the wiki's hand-kept names by position, each with its photo, number,
// age, height and one icon. The age is counted here from the birth date, on the page's one "today".
import type { CurrentSquad, SquadMember } from "../api/types";
import { type HeightView, heightView } from "../height";
import { ageText, NO_POSITION_LABEL, POSITION_LABEL, POSITIONS_BY_SPORT } from "../labels";
import type { IconKind } from "../legend";
import type { PlayerPhoto } from "../player/photo";
import { photoOf } from "../player/photos";
import { links, playerHref } from "../routes";
import { ageOn } from "../today";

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
  icon: IconKind | null;
};

export type SquadModel = {
  season: string;
  coach: { name: string; href: string | null } | null;
  /** The icons on screen, in the legend's order. */
  icons: IconKind[];
  groups: { key: string; title: string; cards: SquadCardModel[] }[];
};

/** One icon a card: home, else naturalized, else foreign. */
function iconOf(member: SquadMember): IconKind | null {
  if (member.home_player) return "home";
  if (member.naturalized) return "naturalized";
  return member.foreign ? "foreign" : null;
}

function cardOf(member: SquadMember, at: number, today: string): SquadCardModel {
  const age = member.birth_date === null ? null : ageOn(member.birth_date, today);
  return {
    key: member.player_id === null ? `${at}.${member.name}` : String(member.player_id),
    name: member.name,
    href: member.player_id === null ? null : links.player(member.player_id),
    number: member.number === null ? null : String(member.number),
    photo: member.player_id === null ? null : photoOf(member.player_id),
    age: age === null ? null : ageText(age),
    height: heightView(member.height_cm),
    icon: iconOf(member),
  };
}

export function squadModel(squad: CurrentSquad, today: string): SquadModel {
  const cards = squad.players.map((member, at) => ({
    position: member.position,
    card: cardOf(member, at, today),
  }));
  const groups = [...POSITIONS_BY_SPORT[squad.sport], null].map((position) => ({
    key: position ?? "none",
    title: position === null ? NO_POSITION_LABEL : POSITION_LABEL[position],
    cards: cards.filter((entry) => entry.position === position).map((entry) => entry.card),
  }));
  const present = new Set(cards.map((entry) => entry.card.icon));
  return {
    season: squad.season.label,
    coach: squad.coach === null ? null : { name: squad.coach.name, href: playerHref(squad.coach) },
    icons: (["home", "naturalized", "foreign"] as const).filter((icon) => present.has(icon)),
    groups: groups.filter((group) => group.cards.length > 0),
  };
}
