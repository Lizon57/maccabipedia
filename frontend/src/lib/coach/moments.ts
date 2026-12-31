// A coach's "high points" (T135), as data: up to four of the games he led. Which games is the
// API's work; here are the words.

import type { CoachPage, Sport } from "../api/types";
import type { LabelPart, MomentStop, MomentsModel } from "../career/moments";
import { hebrewDate, scoreText } from "../format";
import {
  AND_PREFIX,
  againstText,
  COACH_MOMENT_LABEL,
  COACH_TITLE_GAME_LABEL,
  decidedBy,
  GAME_TITLE_LABEL,
  LAST_GAME_LABEL,
  MOMENTS_TITLE,
} from "../labels";
import { links } from "../routes";

type Moment = CoachPage["moments"][number];

function eventText(event: Moment["events"][number], game: Moment["game"]): string {
  switch (event) {
    case "debut":
      return game.result === "win" ? COACH_MOMENT_LABEL.wonDebut : COACH_MOMENT_LABEL.debut;
    case "title":
      return game.title === null ? "" : COACH_TITLE_GAME_LABEL[game.title];
    case "biggest_win":
    case "first_win":
      return COACH_MOMENT_LABEL[event];
    case "last":
      return LAST_GAME_LABEL;
  }
}

/** One stop's events joined, "א, ב וג". */
function labelOf({ events, game }: Moment): LabelPart[] {
  const last = events.length - 1;
  const words = events.map((event, i) => {
    const join = i === 0 ? "" : i === last ? ` ${AND_PREFIX}` : ", ";
    return `${join}${eventText(event, game)}`;
  });
  return [{ kind: "text", text: words.join("") }];
}

function stopOf(sport: Sport, moment: Moment): MomentStop {
  const { game, events } = moment;
  return {
    key: game.id,
    href: links.game(sport, game.id),
    year: game.played_on.slice(0, 4),
    label: labelOf(moment),
    score: game.score === null ? null : scoreText(game.score),
    decided: decidedBy(game),
    opponent: againstText(game.opponent.name),
    date: hebrewDate(game.played_on),
    competition: game.competition.name,
    // A title its game won, unless the label says so.
    line: game.title !== null && !events.includes("title") ? GAME_TITLE_LABEL[game.title] : null,
  };
}

/** The section of one coach, or null with no stop. */
export function coachMomentsModel(page: Pick<CoachPage, "sport" | "moments">): MomentsModel | null {
  if (page.moments.length === 0) return null;
  return {
    title: MOMENTS_TITLE,
    stops: page.moments.map((moment) => stopOf(page.sport, moment)),
    note: null,
  };
}
