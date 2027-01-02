// What the season's squad section shows, as data (T30). The API sends the players already in
// the owner's order (games, then goals / points, then name) and has set `top_scorer`, `captain`
// and the profile flags; this file groups them by position, puts words on every number and
// decides once which players are cards and which fall into the "up to 3 games" line.
// Strings only, no `Date`.
import type { SeasonGames, Sport, SquadCoach, SquadPlayer, SquadStaff } from "../api/types";
import type { Drop } from "../drop";
import { formatNumber, monthYear, shortDate } from "../format";
import { type HeightView, heightView } from "../height";
import {
  cleanSheetsShort,
  cleanSheetsText,
  drawsText,
  FEW_GAMES_PREFIX,
  gamesText,
  goalsText,
  HEAD_COACH_LABEL,
  ICON_LABEL,
  lossesText,
  NEVER_PLAYED,
  NO_POSITION_LABEL,
  ORIGIN_LABEL,
  PARTIAL_LINEUPS_NOTE,
  PLAYERS_LABEL,
  PLAYERS_ORIGIN_LABEL,
  POSITION_LABEL,
  POSITIONS_BY_SPORT,
  playerGamesShort,
  playerGamesText,
  playersCountText,
  pointsText,
  SQUAD_POINTS_STAR_NOTE,
  SQUAD_STAR_NOTE,
  SQUAD_TITLE,
  STAFF_TITLE,
  TOP_SCORER_LABEL,
  topScorerNotEnoughText,
  winsText,
} from "../labels";
import { ICON_ORDER, type IconKind, type LegendItem } from "../legend";
import { ORIGINS } from "../players/address";
import { coachHref, playerHref } from "../routes";

/** A text with a phone form; `short` equals `full` when the words do not change. */
export type Words = { full: string; short: string };

/** A players-with-few-games line is for positions where at least two players have this few. */
export const FEW_GAMES_MAX = 3;

export type PlayerCardModel = {
  id: number;
  name: string;
  /** His player page, or null (the page is off, or he has none: the name stays plain text). */
  href: string | null;
  /** null: no badge (never "לא ידוע"). 0 is a real number. */
  number: number | null;
  games: Words;
  /** "17 שערים" / "1,022 נקודות"; null for none or unknown. */
  scored: string | null;
  clean: Words | null;
  /** Basketball and volleyball only; null when unknown. */
  height: HeightView | null;
  icons: IconKind[];
  topScorer: boolean;
  /** What "שחקן בית או זר" picks him by; null: none of the three. */
  origin: SquadPlayer["origin"];
};

export type FewGamesLine = {
  prefix: string;
  items: {
    id: number;
    number: number | null;
    name: string;
    href: string | null;
    note: string | null;
    origin: SquadPlayer["origin"];
  }[];
};

export type PositionRowModel = {
  key: string;
  title: string;
  count: Words;
  cards: PlayerCardModel[];
  few: FewGamesLine | null;
};

export type CoachRow = {
  /** Unique in the card: one person can have two stints. */
  key: string;
  /** null: a placeholder name, shown as "לא ידוע". */
  name: string | null;
  /** His coach page, or null. */
  href: string | null;
  role: Words;
  record: string;
};

export type StaffForm = "solo" | "multi" | "coach-roles" | "multi-roles";

export type StaffCardModel = {
  title: string;
  coaches: CoachRow[];
  staff: { key: string; name: string; role: string | null }[];
  form: StaffForm;
};

/** "שחקן בית או זר" over the squad (T197). Nothing of it is in the address. */
export type SquadOriginModel = {
  /** No choice is current: the page knows what the reader chose. */
  drop: Drop;
  /** The bar's count with each choice. */
  counts: Partial<Record<NonNullable<SquadPlayer["origin"]>, string>>;
};

export type SquadModel = {
  title: string;
  /** "לפי ההרכבים הידועים" when some official game has no or a short lineup; else null. */
  partialNote: string | null;
  staff: StaffCardModel | null;
  /** Null: nobody of the season is marked, so there is nothing to choose. */
  origin: SquadOriginModel | null;
  rows: PositionRowModel[];
  /** "43 שחקנים", the sum of the position counts, shown on the closed bar; null with no player
   * (staff only). */
  countText: string | null;
  legend: LegendItem[];
  topScorerLabel: string;
  /** "אין מספיק נתונים כדי לקבוע את מלך השערים": the season records too few games to mark one. */
  topScorerNote: string | null;
  /** The meaning of a "*" after a goal count; null when no card has one. */
  starNote: string | null;
};

function iconsOf(player: SquadPlayer): IconKind[] {
  const has: Record<IconKind, boolean> = {
    captain: player.captain,
    home: player.home_player,
    naturalized: player.naturalized,
    foreign: player.foreign,
  };
  return ICON_ORDER.filter((kind) => has[kind]);
}

/** "17 שערים", with a star when some game of his has goals or points not known. */
function scoredText(sport: Sport, value: number | null, partial: boolean): string | null {
  if (value === null || value <= 0) return null;
  const text = sport === "football" ? goalsText(value) : pointsText(value);
  return partial ? `${text}*` : text;
}

function cardOf(sport: Sport, player: SquadPlayer): PlayerCardModel {
  const played = player.games > 0;
  return {
    id: player.person.id,
    name: player.person.name,
    href: playerHref(player.person),
    number: player.number,
    games: { full: playerGamesText(player.games), short: playerGamesShort(player.games) },
    // A player who never played shows only "לא שיחק".
    scored: played ? scoredText(sport, player.scored, player.scored_partial) : null,
    clean:
      played && player.clean_sheets > 0
        ? {
            full: cleanSheetsText(player.clean_sheets),
            short: cleanSheetsShort(player.clean_sheets),
          }
        : null,
    height: sport === "football" ? null : heightView(player.height_cm),
    icons: iconsOf(player),
    topScorer: player.top_scorer,
    origin: player.origin,
  };
}

/** Players of a position with few games are one line under the cards when two or more have so
 * few and somebody has more; the top scorer always keeps a card. */
function splitFew(players: SquadPlayer[]): { cards: SquadPlayer[]; few: SquadPlayer[] } {
  const few = players.filter((p) => p.games <= FEW_GAMES_MAX && !p.top_scorer);
  const hasMore = players.some((p) => p.games > FEW_GAMES_MAX);
  if (few.length < 2 || !hasMore) return { cards: players, few: [] };
  return { cards: players.filter((p) => !few.includes(p)), few };
}

function fewLine(sport: Sport, few: SquadPlayer[]): FewGamesLine {
  return {
    prefix: FEW_GAMES_PREFIX,
    items: few.map((p) => ({
      id: p.person.id,
      number: p.number,
      name: p.person.name,
      href: playerHref(p.person),
      // A goal or point count in brackets; "לא שיחק" for one who never played.
      note: p.games > 0 ? scoredText(sport, p.scored, p.scored_partial) : NEVER_PLAYED,
      origin: p.origin,
    })),
  };
}

function rowOf(sport: Sport, key: string, title: string, players: SquadPlayer[]): PositionRowModel {
  const { cards, few } = splitFew(players);
  const total = playersCountText(players.length);
  return {
    key,
    title,
    count: { full: total, short: String(players.length) },
    cards: cards.map((p) => cardOf(sport, p)),
    few: few.length > 0 ? fewLine(sport, few) : null,
  };
}

/** A row per position in the sport's order, "ללא עמדה" last; one row "שחקנים" when no player has
 * a position. A position with no player has no row. */
function positionRows(sport: Sport, players: SquadPlayer[]): PositionRowModel[] {
  if (players.every((p) => p.position === null)) {
    return players.length > 0 ? [rowOf(sport, "all", PLAYERS_LABEL, players)] : [];
  }
  const rows: PositionRowModel[] = [];
  for (const position of POSITIONS_BY_SPORT[sport]) {
    const inRow = players.filter((p) => p.position === position);
    if (inRow.length > 0) rows.push(rowOf(sport, position, POSITION_LABEL[position], inRow));
  }
  // A position of another sport (a data slip) lands with the unpositioned players.
  const placed = new Set<string>(POSITIONS_BY_SPORT[sport]);
  const rest = players.filter((p) => p.position === null || !placed.has(p.position));
  if (rest.length > 0) rows.push(rowOf(sport, "none", NO_POSITION_LABEL, rest));
  return rows;
}

function datesWords(coach: SquadCoach, lone: boolean): Words {
  const sameDay = coach.first_game === coach.last_game;
  const full = `${HEAD_COACH_LABEL} · ${
    sameDay
      ? shortDate(coach.first_game)
      : `${shortDate(coach.first_game)} עד ${shortDate(coach.last_game)}`
  }`;
  if (lone) return { full, short: HEAD_COACH_LABEL };
  const from = monthYear(coach.first_game);
  const to = monthYear(coach.last_game);
  return { full, short: `${HEAD_COACH_LABEL} · ${from === to ? from : `${from} עד ${to}`}` };
}

function recordText(sport: Sport, coach: SquadCoach): string {
  const parts = [winsText(coach.wins)];
  if (sport === "football") parts.push(drawsText(coach.draws));
  parts.push(lossesText(coach.losses));
  return `${gamesText(coach.games)}: ${parts.join(" · ")}`;
}

/** A person listed twice with the same role still gets two keys (a counter per name and role). */
function staffRows(staff: SquadStaff[]): StaffCardModel["staff"] {
  const seen = new Map<string, number>();
  return staff.map((s) => {
    const base = `${s.role ?? ""}|${s.name}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { key: `${base}|${count}`, name: s.name, role: s.role };
  });
}

function staffCard(
  sport: Sport,
  coaches: SquadCoach[],
  staff: SquadStaff[],
): StaffCardModel | null {
  if (coaches.length === 0 && staff.length === 0) return null;
  const lone = coaches.length === 1;
  let form: StaffForm;
  if (staff.length > 0) form = lone ? "coach-roles" : "multi-roles";
  else form = lone ? "solo" : "multi";
  return {
    title: STAFF_TITLE,
    coaches: coaches.map((c) => ({
      key: `${c.person.id}-${c.first_game}`,
      name: c.person.placeholder ? null : c.person.name,
      href: c.person.placeholder ? null : coachHref(c.person),
      role: datesWords(c, lone),
      record: recordText(sport, c),
    })),
    staff: staffRows(staff),
    form,
  };
}

function legendOf(sport: Sport, rows: PositionRowModel[]): LegendItem[] {
  const seen = new Set<IconKind>();
  let top = false;
  for (const row of rows) {
    for (const card of row.cards) {
      for (const icon of card.icons) seen.add(icon);
      if (card.topScorer) top = true;
    }
  }
  const items: LegendItem[] = ICON_ORDER.filter((kind) => seen.has(kind)).map((kind) => ({
    key: kind,
    kind: "icon",
    icon: kind,
    label: ICON_LABEL[kind],
  }));
  if (top) items.push({ key: "top", kind: "top-scorer", label: TOP_SCORER_LABEL[sport] });
  return items;
}

function originOf(players: SquadPlayer[]): SquadOriginModel | null {
  const counts = ORIGINS.map((origin) => ({
    origin,
    count: players.filter((p) => p.origin === origin).length,
  }));
  if (counts.every(({ count }) => count === 0)) return null;
  return {
    drop: {
      key: "squad-origin",
      label: PLAYERS_ORIGIN_LABEL,
      filter: true,
      choices: counts.map(({ origin, count }) => ({
        value: origin,
        label: ORIGIN_LABEL[origin],
        count: formatNumber(count),
        empty: count === 0,
      })),
    },
    counts: Object.fromEntries(
      counts.map(({ origin, count }) => [origin, playersCountText(count)]),
    ),
  };
}

/** The section's model, or null when the season has neither lineups nor staff (no section). */
export function squadModel(data: SeasonGames): SquadModel | null {
  const { sport, squad } = data;
  // `לא ידוע` is not a player; the API already drops it, this is only a guard.
  const players = squad.players.filter((p) => !p.person.placeholder);
  const staff = staffCard(sport, squad.coaches, squad.staff);
  const rows = positionRows(sport, players);
  if (staff === null && rows.length === 0) return null;
  return {
    title: SQUAD_TITLE,
    partialNote: squad.lineups_partial && rows.length > 0 ? PARTIAL_LINEUPS_NOTE : null,
    staff,
    origin: originOf(players),
    rows,
    // Every player lands in a row, so the rows' sum is the players' count.
    countText: rows.length > 0 ? playersCountText(players.length) : null,
    legend: legendOf(sport, rows),
    topScorerLabel: TOP_SCORER_LABEL[sport],
    starNote: players.some((p) => p.scored_partial && p.games > 0 && (p.scored ?? 0) > 0)
      ? sport === "football"
        ? SQUAD_STAR_NOTE
        : SQUAD_POINTS_STAR_NOTE
      : null,
    topScorerNote: squad.scorers_ranked || rows.length === 0 ? null : topScorerNotEnoughText(sport),
  };
}
