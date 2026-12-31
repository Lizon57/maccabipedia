// Everything the game hero shows, as data. One pure function, so the page and the tests share it.
// The winner comes from the API's `result` only (D66): no result rule is re-derived here.
import type { GameDetail } from "../api/types";
import { formatNumber, hebrewDate, hebrewFullDate } from "../format";
import { GAME_TITLE_LABEL, homeAwayLabel, MACCABI_NAME, resultText, SPORT_LABEL } from "../labels";
import { competitionHref, links, opponentHref, venueHref } from "../routes";

export type HeroSide = {
  name: string;
  score: number | null;
  winner: boolean;
  /** The title badge's words, on Maccabi's side only; null for the opponent and for no title. */
  title: string | null;
  /** The opponent's page, when it has one (T19); null for Maccabi and for a club with no page. */
  href: string | null;
};

export type BreadcrumbKind = "sport" | "season" | "competition";
/** `plain`: the step has no page at all, so it is not "(בקרוב)". */
export type BreadcrumbItem = {
  kind: BreadcrumbKind;
  label: string;
  href: string | null;
  plain?: boolean;
};

export type GameHeroModel = {
  home: HeroSide;
  away: HeroSide;
  resultText: string;
  /** Under the result, for a game decided on penalties only. */
  note: string | null;
  /** Either score has three digits (basketball): smaller digits. */
  longScore: boolean;
  /** The line's first words and the competition's page; null when it has none (unofficial). */
  competition: { name: string; rest: string; href: string | null };
  /** Sport, season, competition: `href` null while the page is not built (muted "(בקרוב)"). */
  breadcrumb: BreadcrumbItem[];
  h1: string;
  /** Without the " | מכביפדיה" suffix (the layout's title template adds it). */
  pageTitle: string;
  /** A fact with a null value is not known, and does not show. */
  facts: { label: string; value: string | null; href?: string }[];
};

const PENALTIES_NOTE = "הוכרע בדו-קרב פנדלים";

function venueFact(game: GameDetail): GameHeroModel["facts"][number] {
  const href = venueHref(game.sport, game.venue_page_id);
  return { label: "מגרש", value: game.venue?.name ?? null, ...(href !== null && { href }) };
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
    href: null,
  };
  const opponent: HeroSide = {
    name: game.opponent.name,
    score: game.score?.opponent ?? null,
    winner: game.result === "loss",
    title: null,
    href: opponentHref(game.sport, game.opponent, game.opponent_has_page),
  };
  const home = maccabiHome ? maccabi : opponent;
  const away = maccabiHome ? opponent : maccabi;

  const result = resultText(game);
  const competition = game.competition.name;
  const fixtureSuffix = game.fixture ? `, ${game.fixture}` : "";
  const named = (side: HeroSide) =>
    side.score === null ? side.name : `${side.name} ${side.score}`;
  const titleSuffix = title === null ? "" : ` · ${title}`;
  const competitionPage = competitionHref(game.sport, game.competition_page_id);

  return {
    home,
    away,
    resultText: result,
    note: game.penalties !== null ? PENALTIES_NOTE : null,
    longScore: (game.score?.maccabi ?? 0) >= 100 || (game.score?.opponent ?? 0) >= 100,
    competition: {
      name: competition,
      rest: game.fixture ? ` · ${game.fixture}` : "",
      href: competitionPage,
    },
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
        href: competitionPage,
        ...(competitionPage === null && { plain: true }),
      },
    ],
    h1: `${named(home)}, ${named(away)} · ${result}${titleSuffix} · ${competition}${fixtureSuffix}`,
    pageTitle: `${home.name} נגד ${away.name} · ${hebrewDate(game.played_on)} · ${competition}`,
    facts: [
      { label: "תאריך", value: hebrewFullDate(game.played_on) },
      { label: "שעה", value: game.kickoff },
      venueFact(game),
      { label: "קהל", value: game.crowd === null ? null : formatNumber(game.crowd) },
      { label: "סוג משחק", value: homeAwayLabel(game.home_away) },
    ],
  };
}
