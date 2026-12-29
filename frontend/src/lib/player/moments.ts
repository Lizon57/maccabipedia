// The player page's "high points" (T92), as data: up to four of his games, each one stop on a
// line. Which games is the API's work; here are the words. Hebrew comes from `labels.ts`.

import type { PlayerPage, Sport } from "../api/types";
import { formatNumber, hebrewDate, scoreText } from "../format";
import {
  AND_PREFIX,
  againstText,
  BEST_GOALS_NOTE,
  BEST_LABEL,
  BEST_POINTS_NOTE,
  decidedBy,
  GAME_TITLE_LABEL,
  goalsText,
  inNthGameText,
  LAST_GAME_LABEL,
  LAST_GAME_SO_FAR_LABEL,
  MOMENT_LABEL,
  MOMENTS_TITLE,
  moreLikeThisText,
  nthGameLabel,
  ONLY_GAME_LABEL,
  pointsText,
} from "../labels";
import { links } from "../routes";

type Moment = PlayerPage["moments"][number];
type MomentEvent = Moment["events"][number];

/** A piece of a stop's label: a number is isolated and read left to right; a `*` stands after it,
 * outside, as in the tables (`cell-text.tsx`). */
export type LabelPart = { kind: "text" | "number"; text: string };

export type MomentStop = {
  key: number;
  href: string | null;
  year: string;
  label: LabelPart[];
  /** "3:0", with "(ט׳)" or "(בפנ׳)" when the score alone does not tell how; null: none known. */
  score: string | null;
  decided: string | null;
  opponent: string;
  date: string;
  competition: string;
  /** The one small line under it, when there is something to add. */
  line: string | null;
};

export type MomentsModel = { title: string; stops: MomentStop[]; note: string | null };

/** What the words of a stop depend on, besides its game. */
type Career = { sport: Sport; current: boolean; onlyGame: boolean };

function scoredText(sport: Sport, count: number): string {
  return sport === "football" ? goalsText(count) : pointsText(count);
}

/** "השיא במשחק: 47* נקודות". */
function bestParts(event: MomentEvent, moment: Moment, sport: Sport, first: boolean): LabelPart[] {
  const count = event.number ?? 0;
  // The record is 2 or more, so the unit is the plural word that follows the number.
  const unit = scoredText(sport, count).slice(formatNumber(count).length);
  const star = moment.best_partial ? "*" : "";
  return [
    { kind: "text", text: `${first ? BEST_LABEL.alone : BEST_LABEL.joined}: ` },
    { kind: "number", text: formatNumber(count) },
    { kind: "text", text: `${star}${unit}` },
  ];
}

function eventParts(
  event: MomentEvent,
  moment: Moment,
  career: Career,
  first: boolean,
): LabelPart[] {
  const text = (value: string): LabelPart[] => [{ kind: "text", text: value }];
  switch (event.kind) {
    case "best":
      return bestParts(event, moment, career.sport, first);
    case "last":
      return text(career.current ? LAST_GAME_SO_FAR_LABEL : LAST_GAME_LABEL);
    case "title":
      return text(moment.game.title === null ? "" : GAME_TITLE_LABEL[moment.game.title]);
    case "game_number":
      return text(nthGameLabel(event.number ?? moment.game_number));
    default:
      return text(MOMENT_LABEL[event.kind]);
  }
}

/** The stop's words: its events joined, "א, ב וג". A career of one game is told as that game,
 * not as its debut and its last. */
function labelOf(moment: Moment, career: Career): LabelPart[] {
  if (career.onlyGame) {
    return [{ kind: "text", text: career.current ? MOMENT_LABEL.debut : ONLY_GAME_LABEL }];
  }
  const last = moment.events.length - 1;
  return moment.events.flatMap((event, i) => {
    const parts = eventParts(event, moment, career, i === 0);
    if (i === 0) return parts;
    const join: LabelPart = { kind: "text", text: i === last ? ` ${AND_PREFIX}` : ", " };
    return [join, ...parts];
  });
}

/** The first that applies: the title its game won, unless the label says so; the other games like
 * the record; the game a first goal or clean sheet came in; and for a career of one game, what he
 * scored in it. */
function lineOf(moment: Moment, career: Career): string | null {
  const has = (...kinds: MomentEvent["kind"][]) =>
    moment.events.some((event) => kinds.includes(event.kind));
  if (moment.game.title !== null && !has("title")) return GAME_TITLE_LABEL[moment.game.title];
  if (career.onlyGame) {
    const scored = moment.scored ?? 0;
    return scored > 0 ? scoredText(career.sport, scored) : null;
  }
  if (moment.more_like_best > 0) return moreLikeThisText(moment.more_like_best);
  if (moment.game_number > 1 && has("first_goal", "first_clean_sheet")) {
    return inNthGameText(moment.game_number);
  }
  return null;
}

function stopOf(moment: Moment, career: Career): MomentStop {
  const { game } = moment;
  return {
    key: game.id,
    href: links.game(career.sport, game.id),
    year: game.played_on.slice(0, 4),
    label: labelOf(moment, career),
    score: game.score === null ? null : scoreText(game.score),
    decided: decidedBy(game),
    opponent: againstText(game.opponent.name),
    date: hebrewDate(game.played_on),
    competition: game.competition.name,
    line: lineOf(moment, career),
  };
}

/** The section of one player, or null with no stop. */
export function momentsModel(
  page: Pick<PlayerPage, "sport" | "moments" | "periods" | "total">,
): MomentsModel | null {
  if (page.moments.length === 0) return null;
  const career: Career = {
    sport: page.sport,
    current: page.periods.at(-1)?.current === true,
    onlyGame: page.total.games === 1,
  };
  const partial = page.moments.some((moment) => moment.best_partial);
  const note = page.sport === "football" ? BEST_GOALS_NOTE : BEST_POINTS_NOTE;
  return {
    title: MOMENTS_TITLE,
    stops: page.moments.map((moment) => stopOf(moment, career)),
    // A career of one game shows no record, so no star and no note.
    note: partial && !career.onlyGame ? note : null,
  };
}
