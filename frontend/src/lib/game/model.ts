// Everything the game page shows, as data (T129): the hero, the neighbours and what is under the
// hero. No React nodes.
import type { Boxscore, GameDetail, GameLink, Sport, TeamSide } from "../api/types";
import { scoreText, shortDate } from "../format";
import { MACCABI_NAME } from "../labels";
import type { PageNotesModel } from "../notes/notes";
import { gameNotes } from "../notes/placeholder";
import { dotted } from "../tile";
import { type BasketballModel, buildBasketball } from "./basketball";
import { buildCoaches, type CoachLine } from "./coaches";
import { type GameHeroModel, gameHeroModel } from "./hero";
import { buildKeepsakes, type GameWords, type KeepsakesModel } from "./keepsakes";
import { buildLineups, type LineupSide } from "./lineups";
import { buildPeriods, type PeriodSport, type PeriodsModel } from "./periods";
import { buildTimeline, type TimelineModel } from "./timeline";
import { buildVolleyball, type VolleyballModel } from "./volleyball";

/** A sport's parts. A part with no data is null or empty and is not drawn, so a game with only
 * some of them shows only those. */
export type BoxscorePartsModel =
  | { sport: "football"; timeline: TimelineModel | null; lineups: LineupSide[] }
  | { sport: "basketball"; periods: PeriodsModel | null; stats: BasketballModel | null }
  | { sport: "volleyball"; periods: PeriodsModel | null; points: VolleyballModel | null };

export type BoxscoreModel =
  /** An awarded game (טכני) that was not played: nothing at all. */
  | { kind: "awarded" }
  /** No boxscore: one muted line. */
  | { kind: "missing" }
  | {
      kind: "told";
      parts: BoxscorePartsModel;
      /** False: no part is drawn, and the muted line says so. */
      drawn: boolean;
      /** The coaches of the teams with no table (T64). */
      coaches: CoachLine[];
      notes: PageNotesModel;
    };

export type GameModel = {
  sport: Sport;
  /** Holds the page's title too. */
  hero: GameHeroModel;
  previous: GameLink | null;
  next: GameLink | null;
  boxscore: BoxscoreModel;
  /** Null: no item with a picture of ours. */
  keepsakes: KeepsakesModel | null;
};

/** What a sport draws, and the sides that got a table (the coach card tells the rest). */
type Told = {
  parts: BoxscorePartsModel;
  drawn: boolean;
  tables: TeamSide[];
  notes: PageNotesModel;
};

type Source = { game: GameDetail; boxscore: Boxscore };

function football({ game, boxscore }: Source): Told {
  const timeline = buildTimeline(boxscore, {
    maccabi: boxscore.sides[0]?.team_name ?? MACCABI_NAME,
    opponent: boxscore.sides[1]?.team_name ?? game.opponent.name,
  });
  const lineups = buildLineups(boxscore);
  return {
    parts: { sport: "football", timeline, lineups },
    drawn: timeline !== null || lineups.length > 0,
    tables: lineups.map((side) => side.side),
    notes: gameNotes(lineups),
  };
}

/** The period strip's model, with the real names of the two sides. */
function strip(boxscore: Boxscore, sport: PeriodSport) {
  const [maccabi, opponent] = boxscore.sides;
  return buildPeriods(boxscore, sport, {
    maccabi: maccabi?.team_name ?? "",
    opponent: opponent?.team_name ?? "",
  });
}

function basketball({ boxscore }: Source): Told {
  const periods = strip(boxscore, "basketball");
  const stats = buildBasketball(boxscore);
  return {
    parts: { sport: "basketball", periods, stats },
    drawn: periods !== null || stats !== null,
    tables: stats?.sides.map((side) => side.side) ?? [],
    notes: gameNotes(stats?.sides ?? []),
  };
}

function volleyball({ boxscore }: Source): Told {
  const periods = strip(boxscore, "volleyball");
  const points = buildVolleyball(boxscore);
  return {
    parts: { sport: "volleyball", periods, points },
    drawn: periods !== null || points !== null,
    tables: points?.sides.map((side) => side.side) ?? [],
    notes: gameNotes(points?.sides ?? []),
  };
}

// One entry per sport; handball fails `tsc` until it is given one.
const SPORT_PARTS: Record<Sport, (source: Source) => Told> = {
  football,
  basketball,
  volleyball,
};

function boxscoreModel(game: GameDetail): BoxscoreModel {
  // `!`, not `=== null`: an API older than the contract has no `boxscore` field at all.
  if (!game.boxscore) return { kind: game.awarded === null ? "missing" : "awarded" };
  // An awarded game has one only when it was played: the API sends it with player rows (T175).
  const { parts, drawn, tables, notes } = SPORT_PARTS[game.sport]({
    game,
    boxscore: game.boxscore,
  });
  return { kind: "told", parts, drawn, coaches: buildCoaches(game.boxscore, tables), notes };
}

/** The opponent and score, the competition and date: under a picture in the viewer. */
function words({ opponent, score, competition, played_on }: GameDetail): GameWords {
  return {
    heading: [opponent.name, ...(score === null ? [] : [" ", { ltr: scoreText(score) }])],
    line: dotted([[competition.name], [{ ltr: shortDate(played_on) }]]),
  };
}

export function gameModel(game: GameDetail): GameModel {
  return {
    sport: game.sport,
    hero: gameHeroModel(game),
    previous: game.previous,
    next: game.next,
    boxscore: boxscoreModel(game),
    keepsakes: buildKeepsakes(game.items, words(game)),
  };
}
