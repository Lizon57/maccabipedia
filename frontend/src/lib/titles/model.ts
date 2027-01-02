// The titles pages' view-models (T75): the portal's banner, its "how many of each" cards and the
// latest titles, and a branch's cabinet. Every number is counted from the one answer
// (`/api/titles`), so the banner, the cards and the cabinets always agree. The words of the
// banner are the live wiki's; only the numbers in them are ours.
import type {
  CupName,
  GameSummary,
  LatestTitle,
  PlayerTitles,
  Sport,
  SportTitles,
  TitlesPage,
} from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import type { CrumbItem } from "@/lib/crumbs";
import type { Drop } from "@/lib/drop";
import { formatNumber, hebrewDate, scoreText, shortDate } from "@/lib/format";
import {
  BEHIND_TITLE,
  resultText,
  SPORT_LABEL,
  TITLED_TITLE,
  titlesCountText,
  UNKNOWN,
} from "@/lib/labels";
import { onePlace, type TocPart } from "@/lib/page-toc";
import { SPORTS } from "@/lib/params";
import { bannerPicture } from "@/lib/pictures";
import {
  cupDrop,
  LEADER_FILTER_NAMES,
  type LeaderFilters,
  NO_LEADER_FILTERS,
  whoDrops,
} from "@/lib/player-filters";
import { keptQuery, type QueryParams } from "@/lib/query";
import { paths } from "@/lib/routes";
import { type TitledModel, titledModel } from "@/lib/titled-players";
import { isLeagueAndCup, TREBLE } from "./double";
import {
  fittingTitles,
  NO_TITLES_FILTERS,
  parseTitlesFilters,
  pickTitles,
  TITLES_FILTER_NAMES,
  type TitlesFilters,
  titlesDrops,
} from "./filters";
import { type ShelfSpan, shelfSpans } from "./layout";

export type Photo = { src: string; srcSet: string; focus: string };

/** The three photos of the live wiki's titles banner. `sourceWidth` only for the one stored narrower
 * than our widest banner. */
const PHOTOS: Readonly<Record<Sport, { file: string; sourceWidth?: number; focus: string }>> = {
  football: { file: "football.jpg", focus: "center 30%" },
  basketball: { file: "basketball-740.webp", sourceWidth: 740, focus: "center 30%" },
  volleyball: { file: "volleyball.jpg", focus: "center 40%" },
};

export function branchPhoto(sport: Sport): Photo | null {
  const { file, sourceWidth, focus } = PHOTOS[sport];
  const files = bannerPicture(`titles/banner/${file}`, sourceWidth);
  return files === null ? null : { ...files, focus };
}

/** A Hebrew prefix letter on a count: a hyphen only before a digit ("ל־6 זכיות", "לזכייה אחת"). */
function prefixed(letter: string, text: string): string {
  return /^\d/.test(text) ? `${letter}־${text}` : `${letter}${text}`;
}

/** "זכייה אחת", "6 זכיות". */
function winsCount(count: number): string {
  return count === 1 ? "זכייה אחת" : `${formatNumber(count)} זכיות`;
}

/** "אליפות אחת", "16 אליפויות". */
function championshipsCount(count: number): string {
  return count === 1 ? "אליפות אחת" : `${formatNumber(count)} אליפויות`;
}

/** "גביע מדינה אחד", "11 גביעי מדינה". */
function stateCupsCount(count: number): string {
  return count === 1 ? "גביע מדינה אחד" : `${formatNumber(count)} גביעי מדינה`;
}

function sportOf(page: TitlesPage, sport: Sport) {
  const found = page.sports.find((entry) => entry.sport === sport);
  if (found === undefined) throw new Error(`the titles answer has no ${sport}`);
  return found;
}

/** The wins of one shelf kind of a sport: the championships, the State Cup. */
function winsOf(page: TitlesPage, sport: Sport, cup: CupName): number {
  return sportOf(page, sport)
    .groups.filter((group) => group.cup === cup)
    .reduce((sum, group) => sum + group.wins.length, 0);
}

/** One slide a branch: its words with the branch's numbers, the button to its cabinet. */
export function bannerSlides(page: TitlesPage): BannerSlide[] {
  const count = (sport: Sport) => sportOf(page, sport).count;
  const championships = winsOf(page, "volleyball", "plate");
  const cups = winsOf(page, "volleyball", "state_cup");
  const others = sportOf(page, "volleyball").count - championships - cups;
  const words: Record<Sport, { title: string; text: string }> = {
    football: {
      // "The fifth star" is fixed text: with the 30th championship it is no longer true.
      title: "הכוכב החמישי כבר כאן!",
      text: `קבוצת הכדורגל אספה את הכוכב החמישי, ובארון כבר ${titlesCountText(count("football"))}. בעמוד התארים תגלו את כל הגביעים והצלחות, עונה אחר עונה.`,
    },
    basketball: {
      title: `הכדורסל חוגגים ${titlesCountText(count("basketball"))}`,
      text: `מכונת התארים שלא מפסיקה לזלול עוד משנות החמישים הגיעה כבר ${prefixed("ל", winsCount(count("basketball")))}. בואו נראה אם אתם זוכרים את המספרים המלאים!`,
    },
    volleyball: {
      title: "עושים כבוד לכדורעף",
      text: `עם ${championshipsCount(championships)} ${prefixed("ו", stateCupsCount(cups))}, מכבי כדורעף היא אימפריה! מלבד זאת, הקבוצה זכתה בעוד ${titlesCountText(others)}. יודעים אילו?`,
    },
  };
  return SPORTS.map((sport) => ({
    key: sport,
    ...words[sport],
    button: `לארון התארים ב${SPORT_LABEL[sport]}`,
    href: paths.cabinet(sport),
    photo: branchPhoto(sport),
    credit: null,
  }));
}

// --- "כמה מכל תואר" ---

export type CountRow = { key: string; name: string; count: string; share: number };
export type SportCard = {
  sport: Sport;
  label: string;
  total: string;
  rows: CountRow[];
  href: string;
  button: string;
};

/** A card a branch: its total and a row per competition. One scale for all the cards: a bar is its
 * count's share of the largest count of any branch. */
export function sportCards(page: TitlesPage): SportCard[] {
  const largest = Math.max(
    1,
    ...page.sports.flatMap((entry) => entry.groups.map((group) => group.wins.length)),
  );
  return SPORTS.map((sport) => {
    const entry = sportOf(page, sport);
    return {
      sport,
      label: SPORT_LABEL[sport],
      total: formatNumber(entry.count),
      rows: entry.groups.map((group) => ({
        key: group.name,
        name: group.name,
        count: formatNumber(group.wins.length),
        share: (group.wins.length / largest) * 100,
      })),
      href: paths.cabinet(sport),
      button: `לארון התארים ב${SPORT_LABEL[sport]}`,
    };
  });
}

// --- "התואר האחרון" ---

/** "ניצחון 3:1 על X": how the title game went. `words` and `score` are the linked part. */
export type ResultLine = {
  words: string;
  score: string;
  preposition: "על" | "מול";
  /** The club, or null when the wiki does not say. */
  opponent: string | null;
  /** What a screen reader says for the link, naming the title. */
  label: string;
};

export type LatestGame = {
  href: string;
  /** `17.09.2026`. */
  date: string;
  /** `17 בספטמבר 2026`. */
  fullDate: string;
  venue: string | null;
  line: ResultLine | null;
};

export type LatestEntry = {
  key: string;
  sport: Sport;
  sportLabel: string;
  name: string;
  cup: CupName;
  season: string;
  seasonHref: string;
  game: LatestGame | null;
};

/** The line of a game: the result as the game says it (a draw sealed on penalties is "ניצחון בפנדלים"),
 * its score, and the opponent. Null with no result or no score: no words for what we do not know. */
export function resultLine(game: GameSummary, title: string): ResultLine | null {
  if (game.result === null || game.score === null) return null;
  const words = resultText(game);
  const score = scoreText(game.score);
  const preposition = game.result === "win" ? "על" : "מול";
  const opponent = game.opponent.name === UNKNOWN ? null : game.opponent.name;
  return {
    words,
    score,
    preposition,
    opponent,
    label: `${words} ${score}${opponent === null ? "" : ` ${preposition} ${opponent}`}, ${title}`,
  };
}

function latestEntry(sport: Sport, title: LatestTitle): LatestEntry {
  const game = title.game;
  const spoken = `${title.name} ${title.label}`;
  return {
    key: `${sport}-${title.slug}-${title.label}-${title.name}`,
    sport,
    sportLabel: SPORT_LABEL[sport],
    name: title.name,
    cup: title.cup,
    season: title.label,
    seasonHref: paths.season(sport, title.slug),
    game:
      game === null
        ? null
        : {
            href: paths.game(sport, game.id),
            date: shortDate(game.played_on),
            fullDate: hebrewDate(game.played_on),
            venue: game.venue?.name ?? null,
            line: resultLine(game, spoken),
          },
  };
}

/** The newest title on a stage and the ones before it in a list. */
export function latestModel(page: TitlesPage): {
  stage: LatestEntry | null;
  before: LatestEntry[];
} {
  const [first, ...rest] = page.latest.map((title) => latestEntry(title.sport, title));
  return { stage: first ?? null, before: rest };
}

// --- The portal ---

export type TitlesModel = {
  slides: BannerSlide[];
  /** The filters of the cards. */
  drops: Drop[];
  /** The kinds of cup the latest titles draw. */
  cups: CupName[];
  cards: SportCard[];
  stage: LatestEntry | null;
  before: LatestEntry[];
};

export function titlesModel(
  page: TitlesPage,
  asked: TitlesFilters = NO_TITLES_FILTERS,
): TitlesModel {
  const filters = fittingTitles(page.sports, asked);
  const left = page.sports.map((entry) => pickTitles(entry, filters));
  const { stage, before } = latestModel(page);
  return {
    slides: bannerSlides(page),
    cups: [stage, ...before].flatMap((entry) => (entry === null ? [] : [entry.cup])),
    drops: titlesDrops(page.sports, filters),
    cards: sportCards({ ...page, sports: left }),
    stage,
    before,
  };
}

// --- A cabinet ---

/** `label`: once in its shelf. */
export type CabinetWin = { label: string; href: string; spoken: string };
export type CabinetShelf = {
  span: ShelfSpan;
  /** The heading's id: by place, since a name has spaces and Hebrew. */
  id: string;
  key: string;
  name: string;
  count: string;
  /** Its newest title, on a phone's closed line: "האחרון: 2025/26", or the season of an only one. */
  last: string;
  cup: CupName;
  wins: CabinetWin[];
};
/** A season of several titles: the drawn cups say which, and `names` says it to a screen reader. */
export type SeasonOfTitles = { label: string; href: string; cups: CupName[]; names: string };
export type SeasonsOfTitles = { count: string; last: string; seasons: SeasonOfTitles[] };

export type CabinetModel = {
  /** The table of contents: each shelf, then the two sections under the cabinet. */
  toc: TocPart[];
  pageTitle: string;
  description: string;
  crumbs: CrumbItem[];
  sport: Sport;
  label: string;
  total: string;
  /** "126 תארים", "תואר אחד". */
  totalText: string;
  lead: string;
  photo: Photo | null;
  /** The filters of the shelves, and the address without them; the players' own stay in it. */
  drops: Drop[];
  clearHref: string;
  shelves: CabinetShelf[];
  /** Second-tier leagues won: shown in one line, in no count. */
  promotions: { label: string; href: string }[];
  promotionsText: string;
  /** The seasons of a league and a State Cup, and those of three titles or more (T113); each null
   * when the branch has none. A season may be in both. */
  doubles: SeasonsOfTitles | null;
  trebles: SeasonsOfTitles | null;
  /** The most titled players; null when nobody of the branch has a title. */
  titled: TitledModel | null;
  /** The kinds of cup the page draws. */
  cups: CupName[];
};

/** The words before the promotions: "ועוד 4 עליות ליגה, שאינן נספרות בתארים:". */
export function promotionsText(count: number): string {
  if (count === 1) return "ועוד עליית ליגה אחת, שאינה נספרת בתארים:";
  return `ועוד ${formatNumber(count)} עליות ליגה, שאינן נספרות בתארים:`;
}

/** The newest of a shelf's seasons, which stand newest first. */
function lastWin(seasons: readonly string[]): string {
  const newest = seasons[0] ?? "";
  return seasons.length > 1 ? `האחרון: ${newest}` : newest;
}

/** The ids of the cabinet's two own headings (the most titled have their model's). */
export const CABINET_HEADING = "cabinet-title";
export const BEHIND_HEADING = "behind-heading";
export const CABINET_TITLE = "ארון התארים";

/** The titles by the season they were won in, newest first. By the title's own season and not by its
 * page: football's page 1966/68 holds a league title and the cup of 1966/67, which are no double. */
function titlesBySeason(sport: Sport, groups: SportTitles["groups"]): SeasonOfTitles[] {
  const seasons = new Map<string, { slug: string; won: SportTitles["groups"] }>();
  for (const group of groups) {
    for (const { label, slug } of group.wins) {
      const season = seasons.get(label) ?? { slug, won: [] };
      season.won.push(group);
      seasons.set(label, season);
    }
  }
  return [...seasons]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([label, { slug, won }]) => ({
      label,
      href: paths.season(sport, slug),
      cups: won.map((group) => group.cup),
      names: won.map((group) => group.name).join(", "),
    }));
}

function seasonsOfTitles(seasons: SeasonOfTitles[]): SeasonsOfTitles | null {
  if (seasons.length === 0) return null;
  const last = lastWin(seasons.map((season) => season.label));
  return { count: formatNumber(seasons.length), last, seasons };
}

export function cabinetModel(
  page: TitlesPage,
  sport: Sport,
  players: PlayerTitles,
  filters: LeaderFilters = NO_LEADER_FILTERS,
  query: QueryParams = {},
): CabinetModel {
  const entry = sportOf(page, sport);
  const chosen = fittingTitles([entry], parseTitlesFilters(query));
  const left = pickTitles(entry, chosen);
  const spans = shelfSpans(left.groups.length);
  const titled = titledModel(players, filters, {
    drops: [...whoDrops(sport, players.decades), cupDrop(players.cups)],
    clearHref: `${paths.cabinet(sport)}${keptQuery(query, TITLES_FILTER_NAMES)}`,
    clearInRow: true,
  });
  const seasons = titlesBySeason(sport, entry.groups);
  const doubles = seasonsOfTitles(seasons.filter(({ cups }) => isLeagueAndCup(cups)));
  const trebles = seasonsOfTitles(seasons.filter(({ cups }) => cups.length >= TREBLE));
  // By its place in the whole cabinet, so a shelf the reader opened stays his under a filter.
  const placeOf = (name: string) => entry.groups.findIndex((group) => group.name === name);
  const shelves = left.groups.map((group, index) => ({
    span: spans[index] ?? 12,
    id: `shelf-${placeOf(group.name)}`,
    key: group.name,
    name: group.name,
    count: formatNumber(group.wins.length),
    last: lastWin(group.wins.map((win) => win.label)),
    cup: group.cup,
    wins: group.wins.map((win) => ({
      label: win.label,
      href: paths.season(sport, win.slug),
      spoken: group.name,
    })),
  }));
  return {
    pageTitle: `ארון התארים: ${SPORT_LABEL[sport]}`,
    description: `כל התארים הרשמיים של מכבי תל אביב ב${SPORT_LABEL[sport]}, גביע לכל זכייה`,
    crumbs: [
      { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
      { key: "titles", label: "תארים", href: paths.titles() },
      { key: "sport", label: SPORT_LABEL[sport], href: null, plain: true },
    ],
    titled,
    doubles,
    trebles,
    toc: [
      {
        id: CABINET_HEADING,
        label: CABINET_TITLE,
        short: CABINET_TITLE,
        entries: shelves.map(({ id, name }) => ({ id, label: name, count: null })),
      },
      ...(titled === null ? [] : [onePlace(titled.id, TITLED_TITLE)]),
      ...(doubles === null && trebles === null ? [] : [onePlace(BEHIND_HEADING, BEHIND_TITLE)]),
    ],
    cups: [
      ...entry.groups.map((group) => group.cup),
      ...(titled?.cups.map(({ cup }) => cup) ?? []),
    ],
    sport,
    label: SPORT_LABEL[sport],
    total: formatNumber(entry.count),
    totalText: titlesCountText(left.count),
    lead: `${entry.count === 1 ? "תואר רשמי אחד" : `${formatNumber(entry.count)} תארים רשמיים`} ב${SPORT_LABEL[sport]}, גביע לכל זכייה.`,
    photo: branchPhoto(sport),
    drops: titlesDrops([entry], chosen),
    clearHref: `${paths.cabinet(sport)}${keptQuery(query, LEADER_FILTER_NAMES)}`,
    shelves,
    promotions: left.promotions.map((win) => ({
      label: win.label,
      href: paths.season(sport, win.slug),
    })),
    promotionsText: promotionsText(left.promotions.length),
  };
}
