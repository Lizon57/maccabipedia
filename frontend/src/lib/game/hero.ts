// Everything the game hero shows, as data. One pure function, so the page and the tests share it.
// The winner comes from the API's `result` only (D66): no result rule is re-derived here.
import type { GameDetail, Sport } from "../api/types";
import { formatCrowd, hebrewDate, hebrewFullDate } from "../format";
import { GAME_TITLE_LABEL, homeAwayLabel, MACCABI_NAME, resultText, SPORT_LABEL } from "../labels";
import { links } from "../routes";

export type HeroSide = {
  name: string;
  score: number | null;
  winner: boolean;
  /** The title badge's words, on Maccabi's side only; null for the opponent and for no title. */
  title: string | null;
};

export type BreadcrumbKind = "sport" | "season" | "competition";
export type BreadcrumbItem = { kind: BreadcrumbKind; label: string; href: string | null };

export type GameHeroModel = {
  home: HeroSide;
  away: HeroSide;
  resultText: string;
  note: string | null;
  /** Either score has three digits (basketball): smaller digits. */
  longScore: boolean;
  competitionLine: string;
  /** Sport, season, competition: `href` null while the page is not built (muted "(בקרוב)"). */
  breadcrumb: BreadcrumbItem[];
  h1: string;
  /** Without the " | מכביפדיה" suffix (the layout's title template adds it). */
  pageTitle: string;
  /** `value` null shows "לא ידוע". */
  facts: { label: string; value: string | null }[];
};

// A Record over Sport: handball fails `tsc` here until it is given an answer.
const SCORE_UNIT_NOTE: Record<Sport, string | null> = {
  football: null,
  basketball: null,
  volleyball: "התוצאה במערכות",
};

const PENALTIES_NOTE = "הוכרע בדו-קרב פנדלים";

/**
 * A team name in pieces to join with `<wbr />`: split after each "/", the only break a long
 * name such as "הפועל המעפיל/מנשה/עמק" has besides its spaces. `parts.join("")` is the name.
 */
export function nameParts(name: string): string[] {
  return name.split(/(?<=\/)/);
}

export function gameHeroModel(game: GameDetail): GameHeroModel {
  // An unknown home / away (null) puts Maccabi on the home side, as for a neutral ground.
  const maccabiHome = game.home_away !== "away";

  // By truthiness: an API that does not send `title` yet shows no badge, not an empty one.
  const title = game.title ? GAME_TITLE_LABEL[game.title] : null;
  const maccabi: HeroSide = {
    name: MACCABI_NAME,
    score: game.score?.maccabi ?? null,
    winner: game.result === "win",
    title,
  };
  const opponent: HeroSide = {
    name: game.opponent.name,
    score: game.score?.opponent ?? null,
    winner: game.result === "loss",
    title: null,
  };
  const home = maccabiHome ? maccabi : opponent;
  const away = maccabiHome ? opponent : maccabi;

  const result = resultText(game);
  const competition = game.competition.name;
  const fixtureSuffix = game.fixture ? `, ${game.fixture}` : "";
  const named = (side: HeroSide) =>
    side.score === null ? side.name : `${side.name} ${side.score}`;
  const titleSuffix = title === null ? "" : ` · ${title}`;

  return {
    home,
    away,
    resultText: result,
    note: game.penalties !== null ? PENALTIES_NOTE : SCORE_UNIT_NOTE[game.sport],
    longScore: (game.score?.maccabi ?? 0) >= 100 || (game.score?.opponent ?? 0) >= 100,
    competitionLine: game.fixture ? `${competition} · ${game.fixture}` : competition,
    breadcrumb: [
      { kind: "sport", label: SPORT_LABEL[game.sport], href: links.sport(game.sport) },
      {
        kind: "season",
        label: `עונת ${game.season.label}`,
        href: links.season(game.sport, game.season.slug),
      },
      {
        kind: "competition",
        label: competition,
        href: links.competition(game.sport, game.competition.id),
      },
    ],
    h1: `${named(home)}, ${named(away)} · ${result}${titleSuffix} · ${competition}${fixtureSuffix}`,
    pageTitle: `${home.name} נגד ${away.name} · ${hebrewDate(game.played_on)} · ${competition}`,
    facts: [
      { label: "תאריך", value: hebrewFullDate(game.played_on) },
      { label: "שעה", value: game.kickoff },
      { label: "מגרש", value: game.venue?.name ?? null },
      { label: "קהל", value: game.crowd === null ? null : formatCrowd(game.crowd) },
      { label: "סוג משחק", value: homeAwayLabel(game.home_away) },
    ],
  };
}
