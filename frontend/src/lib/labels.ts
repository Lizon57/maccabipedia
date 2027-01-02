import type {
  AwardedName,
  CompetitionRef,
  CupName,
  FootName,
  HomeAwayName,
  LeaderStatName,
  PenaltiesName,
  PositionName,
  ResultName,
  Sport,
  TableColumnName,
  TableGroupKind,
  TitleName,
} from "./api/types";
import { formatNumber } from "./format";

// Exhaustive over the generated unions: tsc fails when the API adds a value.
export const SPORT_LABEL: Record<Sport, string> = {
  football: "כדורגל",
  basketball: "כדורסל",
  volleyball: "כדורעף",
};

export const HOME_AWAY_LABEL: Record<HomeAwayName, string> = {
  home: "בית",
  away: "חוץ",
  neutral: "נייטרלי",
  radius: "רדיוס",
};

/** The label of a game's home / away value; null (the wiki left it blank) is unknown, not a guess. */
export function homeAwayLabel(homeAway: HomeAwayName | null): string | null {
  return homeAway === null ? null : HOME_AWAY_LABEL[homeAway];
}

export const RESULT_LABEL: Record<ResultName, string> = {
  win: "ניצחון",
  draw: "תיקו",
  loss: "הפסד",
};

export const UNKNOWN = "לא ידוע";

/** The wiki's disclaimer for the songs, shown on the song page and on the portal (T49, T50). */
export const DISCLAIMER = {
  title: "הבהרה:",
  before: " מכביפדיה מביאה את השירים מהיציע כלשונם, ללא התערבות, למען המיזם התיעודי. ",
  strong: "אין התיעוד בפלטפורמה זאת מביע תמיכה בגילויי אלימות/גזענות/פגיעה במגזר או במגדר מסוים",
  after: ". השימוש במידע זה על דעת הגולש בלבד.",
};

export const MACCABI_NAME = "מכבי תל אביב";

/** Suffix after the result word: " טכני" for an awarded game, " בפנדלים" for penalties. */
const AWARDED_SUFFIX: Record<AwardedName, string> = { win: " טכני", loss: " טכני" };
const PENALTIES_SUFFIX: Record<PenaltiesName, string> = { won: " בפנדלים", lost: " בפנדלים" };

type ResultFields = {
  result: ResultName | null;
  awarded: AwardedName | null;
  penalties: PenaltiesName | null;
};

/** "ניצחון", "הפסד טכני", "ניצחון בפנדלים"; "תוצאה לא ידועה" when the game has no result. */
export function resultText({ result, awarded, penalties }: ResultFields): string {
  if (result === null) return NO_RESULT;
  let text = RESULT_LABEL[result];
  if (awarded !== null) text += AWARDED_SUFFIX[awarded];
  if (penalties !== null) text += PENALTIES_SUFFIX[penalties];
  return text;
}

/** How a game that was not simply won was decided, short for a game card: "ט׳" (technical),
 * "בפנ׳" (penalties); null for any other. */
export function decidedBy({ awarded, penalties }: Omit<ResultFields, "result">): string | null {
  if (awarded !== null) return "ט׳";
  return penalties !== null ? "בפנ׳" : null;
}

/** The word on a won shelf card: "אליפות" for a top league, "עליית ליגה" for a second-tier one,
 * "זכייה" for any other competition. */
export const TITLE_LABEL: Record<TitleName, string> = {
  championship: "אליפות",
  promotion: "עליית ליגה",
  trophy: "זכייה",
};

/** The words of a game that won a title: "זכייה באליפות" for a league, "זכייה בתואר" for any other
 * competition. The competition is not named: it is on the page already. */
export const GAME_TITLE_LABEL: Record<TitleName, string> = {
  championship: "זכייה באליפות",
  promotion: "עליית ליגה",
  trophy: "זכייה בתואר",
};

/** "35 משחקים רשמיים", "משחק רשמי אחד", "אין משחקים רשמיים". */
export function officialGamesText(count: number): string {
  if (count === 0) return "אין משחקים רשמיים";
  return count === 1 ? "משחק רשמי אחד" : `${formatNumber(count)} משחקים רשמיים`;
}

/** "30 משחקים", "משחק אחד" (0 gives "0 משחקים"). */
export function gamesText(count: number): string {
  return count === 1 ? "משחק אחד" : `${formatNumber(count)} משחקים`;
}

/** "ב־55 משחקים", "במשחק אחד". */
export const inGamesText = (count: number): string =>
  count === 1 ? "במשחק אחד" : `ב־${gamesText(count)}`;

/** "תוצאה לא ידועה": a game whose result nobody wrote. */
export const NO_RESULT = "תוצאה לא ידועה";

/** The word under the titles number: "תואר" for one, "תארים" otherwise. */
export function titlesWord(count: number): string {
  return count === 1 ? "תואר" : "תארים";
}

// ---- Season squad (T30) ----

/** The squad's position values, one enum across the sports (as the API names them). */
export type SquadPosition = PositionName;

/** The row heading of each position, and its place in the page: the order of each sport's list. */
export const POSITION_LABEL: Record<SquadPosition, string> = {
  goalkeeper: "שוערים",
  defender: "הגנה",
  midfielder: "קישור",
  attacker: "התקפה",
  guard: "גארדים",
  forward: "פורוורדים",
  center: "סנטרים",
  libero: "ליברו",
  outside_hitter: "קבלנים",
  setter: "מוסרים",
  middle_blocker: "חוסמי אמצע",
  opposite: "מצליבים",
};

export const POSITIONS_BY_SPORT: Record<Sport, readonly SquadPosition[]> = {
  football: ["goalkeeper", "defender", "midfielder", "attacker"],
  basketball: ["guard", "forward", "center"],
  volleyball: ["libero", "outside_hitter", "setter", "middle_blocker", "opposite"],
};

/** The last row: players with no position. */
export const NO_POSITION_LABEL = "ללא עמדה";
/** The only row when no player of the season has a position. */
export const PLAYERS_LABEL = "שחקנים";

export const SQUAD_TITLE = "סגל וצוות מקצועי";
export const STAFF_TITLE = "הצוות המקצועי";
export const PARTIAL_LINEUPS_NOTE = "לפי ההרכבים הידועים";
export const HEAD_COACH_LABEL = "מאמן";

/** A listed player with no game. */
export const NEVER_PLAYED = "לא שיחק";

/** "46 משחקים", "משחק אחד", "לא שיחק". */
export function playerGamesText(count: number): string {
  if (count === 0) return NEVER_PLAYED;
  return gamesText(count);
}

/** The phone form: "46 מש׳"; "לא שיחק" and "משחק אחד" as in the full form. */
export function playerGamesShort(count: number): string {
  if (count === 0) return NEVER_PLAYED;
  return count === 1 ? "משחק אחד" : `${formatNumber(count)} מש׳`;
}

/** "17 שערים", "שער אחד"; the caller leaves a zero out. */
export function goalsText(count: number): string {
  return count === 1 ? "שער אחד" : `${formatNumber(count)} שערים`;
}

/** "1,022 נקודות", "נקודה אחת"; the caller leaves a zero out. */
export function pointsText(count: number): string {
  return count === 1 ? "נקודה אחת" : `${formatNumber(count)} נקודות`;
}

/** "16 רשתות נקיות", "רשת נקייה אחת". */
export function cleanSheetsText(count: number): string {
  return count === 1 ? "רשת נקייה אחת" : `${formatNumber(count)} רשתות נקיות`;
}

/** The phone form: "16 ללא ספיגה". */
export function cleanSheetsShort(count: number): string {
  return `${formatNumber(count)} ללא ספיגה`;
}

/** "8 ניצחונות", "ניצחון אחד". */
export function winsText(count: number): string {
  return count === 1 ? "ניצחון אחד" : `${formatNumber(count)} ניצחונות`;
}

/** "4 תיקו" (the word does not change). */
export function drawsText(count: number): string {
  return `${formatNumber(count)} תיקו`;
}

/** "6 הפסדים", "הפסד אחד". */
export function lossesText(count: number): string {
  return count === 1 ? "הפסד אחד" : `${formatNumber(count)} הפסדים`;
}

/** The sport's word for the season's best scorer, in the legend and the badge's name. */
export const TOP_SCORER_LABEL: Record<Sport, string> = {
  football: "מלך השערים",
  basketball: "מלך הסלים",
  volleyball: "מלך הנקודות",
};

/** The window that explains a section's signs and colours, and the name of its close button. */
export const LEGEND_TITLE = "מקרא";
export const LEGEND_CLOSE = "סגירת המקרא";

/** The legend's words for the four profile icons (also the icons' accessible names). */
export const ICON_LABEL = {
  captain: "קפטן",
  home: "שחקן בית",
  naturalized: "מתאזרח",
  foreign: "שחקן זר",
} as const;

/** The prefix of the line that gathers a position's few-games players: "עד 3 משחקים: ...". */
export const FEW_GAMES_PREFIX = "עד 3 משחקים";

/** "14 שחקנים", "שחקן אחד": the count beside a position's name. */
export function playersCountText(count: number): string {
  return count === 1 ? "שחקן אחד" : `${formatNumber(count)} שחקנים`;
}

// ---- Season games list (T31) ----

export type CompetitionKind = CompetitionRef["kind"];

export const GAMES_TITLE = "משחקים";
/** Under the games bar of a season with no game at all. */
export const NO_GAMES_TEXT = "אין משחקים ידועים לעונה זו";
/** The accessible name of the kind tab list. */
export const KIND_TABS_LABEL = "בחירת מסגרת";

export const KIND_LABEL: Record<CompetitionKind, string> = {
  league: "ליגה",
  cup: "גביע",
  international: "בינלאומי",
  other: "יתר המסגרות",
};

/** The order of the tabs; a season shows only the kinds it has. */
export const KIND_ORDER: readonly CompetitionKind[] = ["league", "cup", "international", "other"];

// ---- Table of contents (T38) ----

export const TOC_LABEL = "תוכן עניינים";
export const TOP_LABEL = "לראש העמוד";

// Footnotes (T103).
export const CLOSE_LABEL = "סגירה";
export const NOTES_TITLE = "הערות";
export const NOTES_ON_SCREEN = "הערות במסך";
export const noteRefLabel = (number: number): string => `הערה ${number}`;
export const noteBackLabel = (number: number): string => `חזרה למקום של הערה ${number} בעמוד`;
export const notesButtonLabel = (numbers: readonly number[]): string =>
  numbers.length === 1 ? `הערה ${numbers[0]} במסך` : `הערות ${numbers.join(", ")} במסך`;
/** The staff's entry: shorter than its heading ("הצוות המקצועי"). */
export const TOC_STAFF_LABEL = "צוות מקצועי";
/** The parts' names in the bar. */
export const TOC_SQUAD_SHORT = "סגל";
export const TOC_GAMES_SHORT = "משחקים";

// ---- Collectibles (T66, T68): the opponent and season pages ----

export const COLLECT_TITLE = "פריטי אספנות";
export type CollectKind = "poster" | "ticket" | "program" | "scarf";
/** The tile's kinds: the four groups, and the record of the season page's songs tile (T68). */
export type TileKind = CollectKind | "record" | "sticker" | "photo";
export const SONGS_TILE_NAME = "שירי העונה";
/** The word beside the songs tile's number: "שיר" for 1. */
export function songsWord(count: number): string {
  return count === 1 ? "שיר" : "שירים";
}
/** The four collectible groups, in the order of the tiles. */
export const COLLECT_TILES: ReadonlyArray<{ kind: CollectKind; name: string }> = [
  { kind: "poster", name: "כרזות משחק" },
  { kind: "ticket", name: "כרטיסי משחק" },
  { kind: "program", name: "תוכניות משחק" },
  { kind: "scarf", name: "צעיפי משחק" },
];
export const SOON = "(בקרוב)";

/** The word beside a tile's number: "פריט" for 1, "פריטים" otherwise (0 is a number). */
export function itemsWord(count: number): string {
  return count === 1 ? "פריט" : "פריטים";
}

/** The total in the section's title bar: "12 פריטים", "פריט אחד", "0 פריטים". */
export function itemsText(count: number): string {
  return count === 1 ? "פריט אחד" : `${formatNumber(count)} פריטים`;
}
/** The part's name in the phone bar. */
export const TOC_COLLECT_SHORT = "אספנות";

// ---- Player page (T29) ----

/** The one position a player has, as the wiki says it (the squad's rows use the plural). */
export const POSITION_ONE_LABEL: Record<PositionName, string> = {
  goalkeeper: "שוער",
  defender: "הגנה",
  midfielder: "קישור",
  attacker: "התקפה",
  guard: "גארד",
  forward: "פורוורד",
  center: "סנטר",
  libero: "ליברו",
  outside_hitter: "קבלן",
  setter: "מוסר",
  middle_blocker: "חוסם אמצע",
  opposite: "מצליב",
};

export const FOOT_LABEL: Record<FootName, string> = {
  right: "ימין",
  left: "שמאל",
  both: "שתי רגליים",
};

// ---- Tickets (T183): the menu and the portal ----

export const TICKETS_TITLE = "כרטיסים ומנויים";
/** Posters (T193): the menu and the portal. */
export const POSTERS_TITLE = "כרזות";

export const ALL_PLAYERS_LABEL = "כל השחקנים";

/** "7 עונות במכבי", "עונה אחת במכבי". */
export function seasonsAtMaccabiText(count: number): string {
  return count === 1 ? "עונה אחת במכבי" : `${formatNumber(count)} עונות במכבי`;
}

/** The word under the appearances number: "הופעות", "הופעה" for one. */
export function appearancesWord(count: number): string {
  return count === 1 ? "הופעה" : "הופעות";
}

/** After the name, on the card to the other page of one who played and coached (T171). */
export function otherCareerText(other: "coach" | "player", now: boolean): string {
  if (other === "coach") return now ? "גם מאמן את מכבי" : "גם אימן את מכבי";
  return now ? "גם משחק במכבי" : "גם שיחק במכבי";
}
/** "5 תקופות": three and more, on the same card. */
export function spellsText(count: number): string {
  return `${formatNumber(count)} תקופות`;
}
export const OTHER_PAGE_LABEL = { coach: "לעמוד המאמן", player: "לעמוד השחקן" } as const;

export const DETAILS_TITLE = "פרטים";
export const DETAIL_LABEL = {
  position: "עמדה",
  birthDate: "תאריך לידה",
  birthPlace: "מקום לידה",
  height: "גובה",
  foot: "רגל חזקה",
  number: "מספר חולצה",
  numbers: "מספרי חולצה",
} as const;

/** The unit after a height in metres: "1.80 מ׳". */
export const METRES_SUFFIX = "מ׳";

export const AT_MACCABI = "במכבי";
export const PERIOD_UNTIL_NOW = "היום";

/** "3 תקופות במכבי": the label over the period pills of a player who left and came back. */
export function periodsCountText(count: number): string {
  return `${formatNumber(count)} תקופות במכבי`;
}

const PERIOD_ORDINAL = [
  "ראשונה",
  "שנייה",
  "שלישית",
  "רביעית",
  "חמישית",
  "שישית",
  "שביעית",
  "שמינית",
  "תשיעית",
  "עשירית",
] as const;

/** "תקופה שנייה": the grey subtotal row of a player with several periods. `index` counts from 0. */
export function periodRowText(index: number): string {
  const ordinal = PERIOD_ORDINAL[index];
  return ordinal === undefined ? `תקופה ${index + 1}` : `תקופה ${ordinal}`;
}

/** "10 תארים", "תואר אחד" (the card's heading, the icons' name). */
export function titlesCountText(count: number): string {
  return count === 1 ? "תואר אחד" : `${formatNumber(count)} תארים`;
}

export const TITLE_LEGEND_LABEL = "תואר";

export const CAREER_TITLE = "קריירה במכבי";
export const CAREER_VIEWS_LABEL = "איך לסכם את הקריירה";
export const CAREER_VIEW_LABEL = {
  season: "לפי עונה",
  kind: "לפי מסגרת",
  opponent: "לפי יריבה",
} as const;
export const CAREER_FIRST_COLUMN = { season: "עונה", kind: "מסגרת", opponent: "יריבה" } as const;
export const TOTAL_ROW_LABEL = "סך הכול";
export const SCROLL_HINT = "אפשר לגלול את הטבלה הצידה ולמטה";

/** The button that opens a season's competitions; named by its season. */
export function seasonOpenerName(season: string): string {
  return `פירוט לפי מסגרת: ${season}`;
}
/** The plus / minus of a kind of competition, and of a period. */
export function kindOpenerName(kind: string): string {
  return `פירוט המפעלים: ${kind}`;
}
export function periodOpenerName(period: string): string {
  return `פירוט לפי עונה: ${period}`;
}

/** Under the by-opponent table when he has more opponents than the table lists. */
export function opponentsNoteText(shown: number, all: number): string {
  return `${formatNumber(shown)} היריבות עם הכי הרבה משחקים, מתוך ${formatNumber(all)}`;
}

export const POINTS_STAR_NOTE =
  "* בחלק מהמשחקים לא נרשמו כל הנקודות: הסכום הוא של מה שנרשם, והממוצע הוא רק של המשחקים שנרשמו.";
export const SQUAD_STAR_NOTE =
  "* בחלק מהמשחקים של השחקן לא נרשמו כל השערים, והמספר הוא של מה שנרשם.";
export const SQUAD_POINTS_STAR_NOTE =
  "* בחלק מהמשחקים של השחקן לא נרשמו כל הנקודות, והמספר הוא של מה שנרשם.";
export const FOOTBALL_STAR_NOTE =
  "* בחלק מהמשחקים לא נרשמו כל השערים, הבישולים או הכרטיסים, והמספר הוא של מה שנרשם.";
export const CURRENT_SEASON = "העונה הנוכחית";
export const DASH_NOTE = "קו (–) מסמן נתון שלא ידוע.";
export const BASKETBALL_PARTIAL_NOTE =
  "קליעות, ריבאונדים, אסיסטים וחטיפות לא נרשמו בכל המשחקים, והסכום הוא של מה שנרשם. קו (–) מסמן נתון שנרשם בפחות ממחצית המשחקים.";

/** The facts strip and the table heads: [short, full] (the full name is the heading's title). */
export const PLAYER_STAT = {
  games: ["מש׳", "משחקים"],
  starts: ["בהרכב", "בהרכב הפותח"],
  goals: ["שערים", "שערים"],
  cleanSheets: ["רשתות נקיות", "רשתות נקיות"],
  penalties: ["פנדלים", "מתוכם בפנדל"],
  perGame: ["למשחק", "ממוצע למשחק"],
  assists: ["בישולים", "בישולים"],
  yellow: ["צהובים", "כרטיסים צהובים"],
  red: ["אדומים", "כרטיסים אדומים"],
  points: ["נק׳", "נקודות"],
  two: ["2 נק׳", "קליעות לשתיים"],
  three: ["3 נק׳", "קליעות לשלוש"],
  freeThrows: ["עונשין", "קליעות עונשין"],
  rebounds: ["ריב׳", "ריבאונדים"],
  basketAssists: ["אס׳", "אסיסטים"],
  steals: ["חט׳", "חטיפות"],
  best: ["שיא", "שיא נקודות במשחק"],
  tenPlus: ["10+ נק׳", "משחקים עם 10 נקודות ויותר"],
  wins: ["נצ׳", "ניצחונות"],
  draws: ["ת׳", "תיקו"],
  losses: ["הפ׳", "הפסדים"],
} as const satisfies Record<string, readonly [string, string]>;

/** The strip's own words (the long forms). */
export const STRIP_LABEL = {
  goals: "שערים",
  goalsPerGame: "שערים למשחק",
  assists: "בישולים",
  cleanSheets: "רשתות נקיות",
  starts: "בהרכב",
  points: "נקודות",
  pointsPerGame: "נקודות למשחק",
  basketAssists: "אסיסטים",
  best: "שיא במשחק",
  wins: "ניצחונות",
  draws: "תיקו",
  losses: "הפסדים",
  titles: "תארים",
} as const;

// ---- Player page: from the stand and the album (T51) ----

/** The section's title by what the player has: a song and album tiles, only album tiles, only a song. */
export const ALBUM_TITLE = {
  both: "מהיציע והאלבום",
  album: "מהאלבום",
  song: "מהיציע",
} as const;
export const PLAYER_SONG_LABEL = "שיר השחקן";
/** The song tile's label: "שיר השחקן", and with several songs which one this is: "· 1 מתוך 3". */
export function playerSongLabel(count: number): string {
  return count > 1 ? `${PLAYER_SONG_LABEL} · 1 מתוך ${formatNumber(count)}` : PLAYER_SONG_LABEL;
}
/** The muted line's pieces: the tune ("לפי"), its performer ("של") and the premiere season. */
export const SONG_BASED_ON = "לפי";
export const SONG_OF = "של";
export const SONG_BASED_ON_SONG = "לפי שיר של";
export const STICKERS_TILE_NAME = "מדבקות וקלפים";
export const PHOTOS_TILE_NAME = "תמונות";
/** The word beside the photos tile's number: "תמונה" for 1. */
export function photosWord(count: number): string {
  return count === 1 ? "תמונה" : "תמונות";
}

// ---- Player page: high points (T92) ----

export const MOMENTS_TITLE = "אירועים בולטים";
export const MOMENT_LABEL = {
  debut: "משחק הבכורה",
  first_goal: "השער הראשון",
  first_clean_sheet: "הרשת הנקייה הראשונה",
  derby: "הדרבי הראשון",
  international: "הבכורה הבינלאומית",
  biggest_win: "הניצחון הגדול",
} as const;
export const LAST_GAME_LABEL = "המשחק האחרון";
export const LAST_GAME_SO_FAR_LABEL = "המשחק האחרון עד כה";
export const ONLY_GAME_LABEL = "המשחק היחיד";
/** The record game's label: "השיא במשחק" alone or first, "השיא" after another. */
export const BEST_LABEL = { alone: "השיא במשחק", joined: "השיא" } as const;
/** "ו" before the last of the labels of one stop, a comma between the others. */
export const AND_PREFIX = "ו";

const ORDINALS: Record<number, string> = { 2: "השני", 3: "השלישי" };
/** "השלישי", "ה־100". */
function ordinal(number: number): string {
  return ORDINALS[number] ?? `ה־${formatNumber(number)}`;
}
/** "המשחק ה־100", "המשחק השלישי". */
export function nthGameLabel(number: number): string {
  return `המשחק ${ordinal(number)}`;
}
/** "במשחק השלישי": when the first goal came. */
export function inNthGameText(number: number): string {
  return `במשחק ${ordinal(number)}`;
}
export function moreLikeThisText(count: number): string {
  return count === 1 ? "ועוד משחק כזה" : `ועוד ${formatNumber(count)} משחקים כאלה`;
}
/** "נגד מכבי חיפה"; an opponent nobody wrote down is told as such. */
export function againstText(opponent: string): string {
  return opponent === UNKNOWN ? "נגד יריבה לא ידועה" : `נגד ${opponent}`;
}
export const BEST_GOALS_NOTE = "* לפי המשחקים שבהם הכובשים ידועים";
export const BEST_POINTS_NOTE = "* לפי המשחקים שבהם הנקודות ידועות";

// ---- Opponent page (T19) ----

export const ALL_NAMES_LABEL = "כל השמות";
export const NAMES_GROUP_LABEL = "סטטיסטיקה לפי שם הקבוצה";

/** The word under the games box: "משחקים", "משחק" for one. */
export function gamesWord(count: number): string {
  return count === 1 ? "משחק" : "משחקים";
}

export const BALANCE_TITLE = "מאזן";
export const BALANCE_COLUMNS = {
  competition: "מסגרת",
  games: ["מש׳", "משחקים"],
  wins: ["נצ׳", "ניצחונות"],
  draws: ["תיקו", "תיקו"],
  losses: ["הפ׳", "הפסדים"],
  percent: ["% נצ׳", "אחוז ניצחונות"],
} as const;

/** The sport's word for the goals column and the facts strip. */
export const SCORED_LABEL: Record<Sport, string> = {
  football: "שערים",
  basketball: "נקודות",
  volleyball: "מערכות",
};

export const PLACE_LABEL = { home: "בית", away: "חוץ", neutral: "נייטרלי" } as const;
export const WIN_PERCENT_LABEL = "אחוז ניצחונות";

export const PICK_HINT = "אפשר לבחור שורה אחת או יותר כדי לסנן את המשחקים";

/** "ל־12 המשחקים ברשימה", "למשחק ברשימה": the link from the chosen rows to the games. */
export function toGamesText(count: number | null): string {
  if (count === null) return "למשחקים ברשימה"; // the number is not known yet
  return count === 1 ? "למשחק ברשימה" : `ל־${formatNumber(count)} המשחקים ברשימה`;
}

/** "3 משחקים בלי תוצאה ידועה": under the balance table. */
export function noResultText(count: number): string {
  return count === 1 ? "משחק אחד בלי תוצאה ידועה" : `${formatNumber(count)} משחקים בלי תוצאה ידועה`;
}

export const MEMORY_TITLE = "משחקים לזכור";
export const MEMORY_LABEL = {
  biggestWin: "הניצחון הגדול",
  biggestLoss: "ההפסד הגדול",
  first: "המפגש הראשון",
  last: "המפגש האחרון",
} as const;

export const ALL_GAMES_TITLE = "כל המשחקים";
export const NO_MATCHING_GAMES = "אין משחקים שמתאימים לבחירה";
export const REMOVE_FILTER = "הסרת הסינון";
/** The foot of a list of games while the rest is on the way, and when it did not come (T116). */
export const GAMES_LOADING = "טוענים את כל המשחקים…";
export const GAMES_FAILED = "המשחקים לא נטענו";
/** Without scripts a list shows its first games only. */
export const ALL_GAMES_IN_SEASONS = "כל המשחקים נמצאים בעמודי העונות";
/** The venue page's: a place's games are not meetings. */
export const VENUE_MEMORY_LABEL = {
  ...MEMORY_LABEL,
  first: "המשחק הראשון",
  last: "המשחק האחרון",
} as const;

/** The venue page's facts of its own: one game's result, and the home games. */
export const ONE_GAME_LABEL = "תוצאה";
export const HOME_GAMES_LABEL = "משחקי בית";

export const GAMES_COLUMNS = {
  date: "תאריך",
  result: "תוצאה",
  competition: "מסגרת",
  stage: "שלב",
  place: "בית / חוץ",
  venue: "מגרש",
  opponent: "שם היריבה",
  /** A venue's list, where the names lead to the opponents' pages. */
  "opponent-link": "יריבה",
  season: "עונה",
} as const;
export const SIDE_SCROLL_HINT = "אפשר לגלול את הטבלה הצידה";
export const TO_THE_GAME = "לעמוד המשחק";

// ---- Show all (T96, T97) ----

/** Under a table or a list that holds more than it shows. */
export const SHOW_ALL = "הצג הכל";
export const SHOW_LESS = "הצג פחות";
export const RETRY = "נסו שוב";

// ---- Season leaders (T42) ----

export const LEADERS_TITLE = "שיאנים";
export const TOC_LEADERS_SHORT = "שיאנים";
export const LEADERS_TABS_LABEL = "מסגרות השיאנים";
/** The "all" tab: every official game (the ring tab is "יתר המסגרות"). */
export const LEADERS_ALL_LABEL = "רשמיים";
/** The foot of an opened card while the rest of its list is on the way, and when it did not come. */
export const LEADERS_LOADING = "טוענים את כל השחקנים…";
export const LEADERS_FAILED = "הרשימה המלאה לא נטענה";
/** The title of each list. */
export const LEADER_TITLE: Record<LeaderStatName, string> = {
  appearances: "הופעות",
  goals: "שערים",
  assists: "בישולים",
  yellow: "צהובים",
  points: "נקודות",
  rebounds: "ריבאונדים",
  blocks: "חסימות",
  steals: "חטיפות",
  turnovers: "איבודים",
  fouls: "עבירות",
};
/** Basketball calls an assist "אסיסט". */
export const LEADER_BASKETBALL_ASSISTS = "אסיסטים";

/** The foot of a list recorded in only some of the games: "לפי 3 משחקים מתוך 12". */
export function leadersPartialText(recorded: number, games: number): string {
  return `לפי ${gamesText(recorded)} מתוך ${formatNumber(games)}`;
}

/** Under the cards of a kind: the lists nobody recorded. */
export function leadersMissingText(titles: readonly string[]): string {
  return `במסגרת הזו אין נתונים על ${titles.join(", ")}.`;
}

/** Instead of the tabs, when no kind of competition has a list to show (T73). */
export const LEADERS_NONE_TEXT = "אין מספיק נתונים כדי לדרג שיאנים בעונה זו.";

/** A list recorded in too few of the season's games to name anyone (the season page only). */
export function leadersNotEnoughText(titles: readonly string[]): string {
  return `במסגרת הזו אין מספיק נתונים לדירוג לפי ${titles.join(", ")}.`;
}

/** Under the squad when the season's goals or points are recorded in too few games to name a top scorer. */
export function topScorerNotEnoughText(sport: Sport): string {
  return `אין מספיק נתונים כדי לקבוע את ${TOP_SCORER_LABEL[sport]}.`;
}
/** The accessible name of the leaders' cards, which swipe sideways on a phone. */
export const LEADERS_CARDS_LABEL = "קלפי השיאנים, אפשר לגלול הצידה";

// ---- Season tables (T78) ----

export const TABLES_TITLE = "טבלאות";
export const TOC_TABLES_SHORT = "טבלאות";
export const TABLES_TABS_LABEL = "בחירת טבלה";
export const TABLE_LEAGUE_STAGE = "טבלת הליגה";
export const TABLE_REGULAR_SEASON = "העונה הסדירה";
export const TABLE_NOTES_LABEL = "הערות לטבלה";
export const TABLE_PLACE_HEAD = "מקום";
export const TABLE_TEAM_HEAD = "קבוצה";
export const TABLE_PLAYOFF = "פלייאוף";
export const TABLE_PLAY_IN = "פליי-אין";

/** The pill on the strip: "מקום 1 מתוך 14"; the table that holds only its last rows has no total. */
export function tablePlaceText(place: number, total: number | null): string {
  return total === null
    ? `מקום ${formatNumber(place)}`
    : `מקום ${formatNumber(place)} מתוך ${formatNumber(total)}`;
}

/** The heading above a group of rows; a running season has the two that mark the line only. */
export const TABLE_GROUP_LABEL: Record<
  Exclude<TableGroupKind, "playoff" | "play_in">,
  { done: string; running: string }
> = {
  advanced: { done: "העפילו", running: "העפילו" },
  not_advanced: { done: "לא העפילו", running: "מתחת לקו ההעפלה" },
  relegated: { done: "ירדו ליגה", running: "מקומות הירידה" },
  test: { done: "למשחקי מבחן", running: "למשחקי מבחן" },
};

/** A column's head: the short word (phones, `aria-hidden`) and the full one (read, and seen from 48rem).
 * The `scored` column's words depend on the sport. */
export type TableColumnWords = { short: string; full: string };
const TABLE_COLUMN: Record<Exclude<TableColumnName, "scored">, TableColumnWords> = {
  played: { short: "מש׳", full: "משחקים" },
  won: { short: "נצ׳", full: "ניצחונות" },
  drawn: { short: "ת׳", full: "תיקו" },
  lost: { short: "הפ׳", full: "הפסדים" },
  sets: { short: "מער׳", full: "מערכות" },
  difference: { short: "הפרש", full: "הפרש" },
  points: { short: "נק׳", full: "נקודות" },
};
const TABLE_SCORED: Record<Sport, TableColumnWords> = {
  football: { short: "שע׳", full: "שערים" },
  basketball: { short: "סל׳", full: "סלים" },
  volleyball: { short: "נק״ק", full: "נקודות קטנות" },
};

export function tableColumnWords(column: TableColumnName, sport: Sport): TableColumnWords {
  return column === "scored" ? TABLE_SCORED[sport] : TABLE_COLUMN[column];
}

// ---- Season numbers (T79) ----

export const ARTICLES_TITLE = "כתבות חיצוניות";
export const TOC_ARTICLES_SHORT = "כתבות";
/** The site after an article's title; the site's name alone ("מכבי") would not read as one. */
export const articleSite = (name: string): string => `באתר ${name}`;

export const NUMBERS_TITLE = "מספרים עונתיים";
export const TOC_NUMBERS_SHORT = "מספרים";
export const NUMBERS_TABS_LABEL = "מסגרות המספרים";
export const NUMBERS_BALANCE = "מאזן";
export const NUMBERS_WINS = "ניצחונות";
export const NUMBERS_DRAWS = "תיקו";
export const NUMBERS_LOSSES = "הפסדים";
export const NUMBERS_PER_GAME = "למשחק";
/** The title of the card of two bars, by the sport and what it counts (sets are volleyball's). */
export const NUMBERS_RATIO = {
  goals: { title: "יחס שערים", for: "שערים", against: "ספיגות" },
  points: { title: "יחס נקודות", for: "נקודות זכות", against: "נקודות חובה" },
  sets: { title: "יחס מערכות", for: "מערכות זכות", against: "מערכות חובה" },
} as const;
/** The cells of the box with the rest. */
export const NUMBERS_CELL: Record<string, string> = {
  clean_sheets: "שער נקי",
  yellow: "צהובים",
  red: "אדומים",
  assists: LEADER_BASKETBALL_ASSISTS,
  rebounds: LEADER_TITLE.rebounds,
  blocks: LEADER_TITLE.blocks,
  steals: LEADER_TITLE.steals,
  turnovers: LEADER_TITLE.turnovers,
  fouls: LEADER_TITLE.fouls,
};
/** What the notes call a number: the two cards are "כרטיסים", volleyball's small points "נקודות". */
export const NUMBERS_NOTE_NAME: Record<string, string> = {
  ...NUMBERS_CELL,
  yellow: "כרטיסים",
  red: "כרטיסים",
  points: "נקודות",
};

/** "* אסיסטים, ריבאונדים: נרשמו ב-47 מתוך 51 משחקים": a total over only some of the games. */
export function numbersPartialNote(names: readonly string[], recorded: number, games: number) {
  return `* ${names.join(", ")}: נרשמו ב-${formatNumber(recorded)} מתוך ${formatNumber(games)} משחקים`;
}

/** "– אין מספיק נתונים: …"; the dash is left out when the whole box is (nothing shows "–"). */
export function numbersFewNote(names: readonly string[], dash: boolean): string {
  return `${dash ? "– " : ""}אין מספיק נתונים: ${names.join(", ")}`;
}

/** "חסימות לא נרשמו העונה": in no game of the season. */
export function numbersNeverNote(names: readonly string[]): string {
  return `${names.join(", ")} לא נרשמו העונה`;
}

/** "ריבאונדים נרשמו בפחות ממחצית המשחקים": left out, though a few games have them. */
export function numbersSparseNote(names: readonly string[]): string {
  return `${names.join(", ")} נרשמו בפחות ממחצית המשחקים`;
}

/** "תוצאה לא ידועה: 2 משחקים". */
export function numbersUnknownResultNote(games: number): string {
  return `${NO_RESULT}: ${gamesText(games)}`;
}

/** The name of a portal's three branch links. */
export const BRANCHES_LABEL = "ענף";

// ---- Seasons portal (T09) ----

export const SEASONS_TITLE = "עונות";
export const SEASONS_LIST_TITLE = "כל העונות";
export const SEASONS_TITLES_LABEL = "סינון לפי תואר";
export const SEASONS_ANY_TITLE = "עם תואר";
/** The filter of titles on the seasons and titles pages (T200), and its values over several titles. */
export const TITLE_FILTER_LABEL = "תואר";
export const DOUBLE_UP_LABEL = "דאבל ומעלה";
export const TITLES_WAIT = "מסדרים את הארון…";
export const TITLES_FAIL_TITLE = "התארים לא נטענו";
export const TITLES_NONE_TEXT = "אין תארים בסינון הזה";
export const SEASONS_SORT_LABEL = { new: "מהחדש לישן", old: "מהישן לחדש" } as const;
export const SEASONS_DECADES_LABEL = "עשור";
export const SEASONS_ALL_YEARS = "כל השנים";
export const SEASONS_WAIT = "מסדרים את העונות…";
export const SEASONS_FAIL_TITLE = "העונות לא נטענו";
/** On a season's card, in place of its place in the league. */
export const LEAGUE_CHAMPION = "אלופת המדינה";
export const NO_GAMES_LISTED = "אין משחקים רשומים";

/** "53 תמונות קבוצתיות". */
export function squadPhotosText(count: number): string {
  return count === 1 ? "תמונה קבוצתית אחת" : `${formatNumber(count)} תמונות קבוצתיות`;
}

/** Under a decade: "7 תארים", "בלי תארים". */
export function decadeTitlesText(count: number): string {
  return count === 0 ? "בלי תארים" : titlesCountText(count);
}

// ---- Portals with a filter panel: opponents (T58), venues (T146) ----

/** The decades and the newest season, one filter. */
export const PORTAL_WHEN = "מתי";
/** On the small tile of the newest season. */
export const PORTAL_NOW_TILE = "העונה";
export const PORTAL_PLACE = "איפה";
export const PORTAL_PLACE_LABEL = {
  home: "משחקי בית",
  away: "משחקי חוץ",
  neutral: "מגרש נייטרלי",
} as const;
export const PORTAL_KIND = "מפעל";
export const PORTAL_KIND_LABEL = {
  league: "ליגה",
  cups: "גביעים",
  international: "בינלאומי",
} as const;
export const PORTAL_COUNTRY = "מדינה";
export const PORTAL_ABROAD = "כל חוץ לארץ";
export const PORTAL_RECORD = "מאזן";
export const PORTAL_RECORD_LABEL = {
  ahead: "יותר ניצחונות",
  behind: "יותר הפסדים",
  even: "מאוזן",
  winless: "בלי ניצחון",
  unbeaten: "בלי הפסד",
} as const;
export const PORTAL_TIMES = "כמה פעמים";
export const PORTAL_TIMES_LABEL = {
  once: "משחק אחד",
  few: "2 עד 10 משחקים",
  many: "11 עד 50 משחקים",
  most: "יותר מ־50 משחקים",
} as const;
export const PORTAL_BIG = "רגעים גדולים";
export const PORTAL_BIG_LABEL = {
  final: "משחק גמר",
  title: "המשחק שהביא תואר",
} as const;
export const PORTAL_SORT_LABEL = {
  games: "הכי הרבה משחקים",
  name: "לפי א״ב",
  last: "המשחק האחרון",
  percent: "אחוז ניצחונות (מ־5 משחקים)",
} as const;
export const PORTAL_NONE_TEXT = "נסו שם אחר, או הסירו חלק מהסינון.";

// ---- The portals' tiles (T54) ----

/** The words under a tile's numbers: "ניצחונות", "ניצחון" for one. */
export const tileWinsWord = (count: number): string => (count === 1 ? "ניצחון" : "ניצחונות");
export const TILE_DRAWS_WORD = "תיקו";
export const tileLossesWord = (count: number): string => (count === 1 ? "הפסד" : "הפסדים");
/** The word under a number of titles won. */
export const wonWord = (count: number): string => (count === 1 ? "זכייה" : "זכיות");
export const NEVER_WON_TEXT = "עוד לא ניצחנו";
export const BIGGEST_WIN_PREFIX = "הניצחון הגדול: ";

/** What one portal calls its things. */
export type PortalWords = {
  title: string;
  list: string;
  search: string;
  thisSeason: string;
  none: string;
  wait: string;
  fail: string;
  banner: string;
  one: string;
  many: string;
  /** The banner's sentence begins so: the thing with the most games follows. */
  most: string;
};

export const OPPONENTS_WORDS: PortalWords = {
  title: "יריבות",
  list: "כל היריבות",
  search: "חיפוש יריבה",
  thisSeason: "יריבות העונה",
  none: "לא נמצאו יריבות",
  wait: "מסננים את היריבות…",
  fail: "היריבות לא נטענו",
  banner: "באנר היריבות",
  one: "יריבה אחת",
  many: "יריבות",
  most: "הכי הרבה פגשנו את ",
};

export const VENUES_WORDS: PortalWords = {
  title: "מתקנים",
  list: "כל המתקנים",
  search: "חיפוש מתקן",
  thisSeason: "שיחקנו שם העונה",
  none: "לא נמצאו מתקנים",
  wait: "מסננים את המתקנים…",
  fail: "המתקנים לא נטענו",
  banner: "באנר המתקנים",
  one: "מתקן אחד",
  many: "מתקנים",
  most: "הכי הרבה שיחקנו ב",
};

/** "221 יריבות", "יריבה אחת". */
export function portalCountText(words: PortalWords, count: number): string {
  if (count === 0) return words.none;
  return count === 1 ? words.one : `${formatNumber(count)} ${words.many}`;
}

/** "221 יריבות בכדורגל". */
export const portalInText = (words: PortalWords, count: number, sport: Sport): string =>
  `${portalCountText(words, count)} ב${SPORT_LABEL[sport]}`;

/** "כל היריבות בכדורגל". */
export const portalAllText = (words: PortalWords, sport: Sport): string =>
  `${words.list} ב${SPORT_LABEL[sport]}`;

/** "הצגת 12 יריבות": the button that closes the filters on a phone. */
export const portalShowText = (words: PortalWords, count: number): string =>
  count === 0 ? words.none : `הצגת ${portalCountText(words, count)}`;

/** "עוד יריבות (191)". */
export const portalMoreText = (words: PortalWords, left: string): string =>
  `עוד ${words.many} (${left})`;

export const HOMES_TITLE = "הבתים של מכבי";

/** What a home tile counts: "1,012 משחקי בית", "משחק בית אחד". */
export const homeGamesText = (count: number): string =>
  count === 1 ? "משחק בית אחד" : `${formatNumber(count)} משחקי בית`;

/** "נפתח ב־1962". */
export const openedText = (year: number): string => `נפתח ב־${year}`;

/** "29,400 מקומות". */
export const seatsText = (seats: number): string => `${formatNumber(seats)} מקומות`;

// ---- The filter panel (T58) ----

export const FILTER_TITLE = "סינון";
export const FILTER_REGION = "חיפוש וסינון";
/** The fold of the filters that do not stand open. */
export const FILTER_MORE = "עוד סינונים";
export const FILTER_CLEAR = "ניקוי";
export const FILTER_CLEAR_ALL = "ניקוי הכול";
/** A drop-down with nothing chosen, and the first choice of its list. */
export const ANY_CHOICE = "הכול";
/** Where a list is left with nobody. */
export const FILTER_CLEAR_CHOSEN = "ניקוי הסינון";
/** The × of a search field. */
export const SEARCH_CLEAR_LABEL = "מחיקת החיפוש";
export const FILTER_CLOSE = "סגירת הסינון";
export const FILTER_SORT = "סדר";
export const FILTER_LIST_SEARCH = "חיפוש ברשימה";
export const FILTER_LIST_NONE = "אין כזה ברשימה";
/** The × of a drop-list's sheet. */
export const LIST_CLOSE = "סגירת הרשימה";
export const FILTER_SUBMIT = "חיפוש";
export const FILTER_CHOSEN = "הסינון שנבחר";
/** "הסרת הסינון: ישראל". */
export const filterOffText = (label: string): string => `הסרת הסינון: ${label}`;
/** After the number of filters that are on: "2 פעילים". */
export const filtersOnText = (on: number): string => (on === 1 ? "פעיל" : "פעילים");

// ---- Players portal (T44) ----

export const PLAYERS_TITLE = "שחקנים";
export const PLAYERS_TABS_LABEL = "תצוגות השחקנים";
export const PLAYERS_TAB_LABEL = {
  squad: "הסגל הנוכחי",
  leaders: "שיאנים",
  all: "כל השחקנים",
} as const;
export const PLAYERS_COACH_LABEL = "מאמן";

/** "בן 27": the age on a squad card. */
export function ageText(age: number): string {
  return `בן ${age}`;
}

/** What the "*" after an all-time leader's number means. */
export const PLAYERS_LEADERS_NOTE = "* בחלק מהמשחקים הנתון חסר";

// ---- The most titled players (T93) ----

export const TITLED_TITLE = "שיאני התארים";
/** The seasons of several titles on a cabinet (T113), named as in the live wiki. */
export const BEHIND_TITLE = "מאחורי המספרים";
export const DOUBLES_TITLE = "דאבלים";
export const DOUBLES_LEAD = "אליפות וגביע המדינה באותה עונה";
export const TREBLES_TITLE = "שלושה תארים ויותר בעונה";
const CUP_NAME: Record<Exclude<CupName, "super_cup">, string> = {
  plate: "אליפות",
  state_cup: "גביע המדינה",
  international: "בינלאומי",
  other: "גביעים נוספים",
};

/** What a drawn cup stands for, after its number when one is given ("1 גביע נוסף"): the super cup
 * has another name in each branch. */
export function cupName(sport: Sport, cup: CupName, count?: number): string {
  if (cup === "other" && count === 1) return "גביע נוסף";
  if (cup === "super_cup") return sport === "football" ? "אלוף האלופים" : "סופרקאפ";
  return CUP_NAME[cup];
}

const WON_CUP: Record<Exclude<CupName, "super_cup">, string> = {
  plate: "באליפות",
  state_cup: "בגביע המדינה",
  international: "בתואר בינלאומי",
  other: "בגביע נוסף",
};

/** "409 שחקנים זכו בתואר"; with a chosen title, "312 שחקנים זכו באליפות". */
export function wonTitleText(count: number, cup?: Exclude<CupName, "super_cup">): string {
  const won = cup === undefined ? "בתואר" : WON_CUP[cup];
  return count === 1 ? `שחקן אחד זכה ${won}` : `${formatNumber(count)} שחקנים זכו ${won}`;
}

// ---- The filters of the lists of players (T197) ----

export const PLAYERS_ORIGIN_LABEL = "שחקן בית או זר";
export const ORIGIN_LABEL = {
  home: "שחקן בית",
  foreign: "זר",
  naturalized: "מתאזרח",
} as const;
export const PLAYERS_NOW_LABEL = "בסגל הנוכחי";
/** On the small tile of the current squad. */
export const PLAYERS_NOW_TILE = "בסגל";
/** Over the titles a player won, and over those the most titled are ranked by. */
export const PLAYERS_TITLES_LABEL = "תארים";
export const TITLE_CHOICE_LABEL = {
  plate: CUP_NAME.plate,
  state_cup: CUP_NAME.state_cup,
  international: CUP_NAME.international,
  ten: "10 ומעלה",
  none: "בלי תואר",
} as const;
/** The choices of the most titled. */
export const CUP_CHOICE_LABEL = CUP_NAME;
export const PLAYERS_GAMES_LABEL = "כמה משחקים";
/** A range of digits reads left to right, as the years do: in the page's direction "2–49" would show
 * as "49–2". Invisible marks, so it holds wherever the words go. */
const leftToRight = (range: string): string => `\u2066${range}\u2069`;

export const GAMES_CHOICE_LABEL = {
  "1": "1",
  "2-49": leftToRight("2–49"),
  "50-99": leftToRight("50–99"),
  "100": leftToRight("100+"),
} as const;
/** The same on a chip, which stands alone. */
export const GAMES_CHIP_LABEL = {
  "1": "משחק אחד",
  "2-49": `${leftToRight("2–49")} משחקים`,
  "50-99": `${leftToRight("50–99")} משחקים`,
  "100": "100 משחקים ומעלה",
} as const;
export const PLAYERS_HAS_LABEL = "יש באתר";
export const HAS_CHOICE_LABEL = {
  song: "שיר",
  stickers: "מדבקות וקלפים",
  photos: "תמונות",
  coach: "עמוד מאמן",
} as const;
export const PER_LABEL = { total: "סך הכול", game: "ממוצע למשחק" } as const;
/** Over the drop-down of the two. */
export const PER_TITLE = "חישוב";
export const SQUAD_SORT_LABELS = { position: "לפי עמדה", games: "הכי הרבה משחקים" } as const;
/** Under the leaders' drop-downs while a decade is chosen. */
export const ALL_TIME_NOTE = "המספרים הם מכל השנים במכבי";
/** Under the cards of averages. */
export const leastGamesText = (games: number): string => `לפחות ${formatNumber(games)} משחקים`;

export const PLAYERS_SEARCH_LABEL = "חיפוש לפי שם";
export const PLAYERS_POSITION_LABEL = "עמדה";
export const PLAYERS_SORT_LABELS = {
  games: "הכי הרבה משחקים",
  name: "שם (א-ת)",
  newest: "מהחדש לישן",
  titles: "הכי הרבה תארים",
} as const;
export const PLAYERS_NONE_TITLE = "לא נמצאו שחקנים";
/** The button that shuts the filters on a phone. */
export const playersShowText = (count: number): string =>
  count === 0 ? PLAYERS_NONE_TITLE : `הצגת ${playersCountText(count)}`;
export const PLAYERS_LIST_NOTE = "* חלק מהמשחקים בלי נתון · קו (–) מסמן נתון שלא ידוע";
export const PLAYERS_WAIT = "טוענים את השחקנים…";
export const PLAYERS_FAIL_TITLE = "השחקנים לא נטענו";

/** Under the title of a portal's list that did not come; the second when a filter is chosen. */
export const FAIL_TEXT = "אפשר לנסות שוב.";
export const FAIL_FILTERED_TEXT = "הסינון שבחרתם נשמר. אפשר לנסות שוב.";
export const SONGS_FAIL_TITLE = "השירים לא נטענו";

/** "הכי הרבה שערים" / "הכי הרבה נקודות". */
export function mostScoredText(unit: string): string {
  return `הכי הרבה ${unit}`;
}

/** "שנות ה־90", "שנות ה־2000". */
export function decadeText(decade: number): string {
  const short = decade < 2000 && decade % 100 !== 0 ? decade % 100 : decade;
  return `שנות ה־${short}`;
}

/** "(7 עונות)": after the first and last year of a player with many spells. */
export function seasonsCountText(count: number): string {
  return count === 1 ? "עונה אחת" : `${formatNumber(count)} עונות`;
}

/** The unit after a number on a phone: "1 משחק", "12 משחקים". */
export function gameWord(count: number): string {
  return count === 1 ? "משחק" : "משחקים";
}

export function morePlayersText(count: number): string {
  return count === 1 ? "עוד שחקן אחד" : `עוד ${formatNumber(count)} שחקנים`;
}

export function shownOfText(shown: number, total: number): string {
  return `מוצגים ${formatNumber(shown)} מתוך ${formatNumber(total)}`;
}

// ---- Coach page (T135) ----

export const COACHES_LABEL = "מאמנים";
export const COACH_TITLE_WORD = "מאמן";
export const HEAD_COACH_ROLE = "מאמן ראשי";
export const COACH_DETAIL_LABEL = { role: "תפקיד", deathDate: "תאריך פטירה" } as const;
export const COACH_SONG_LABEL = "שיר המאמן";
/** The song tile's label, as `playerSongLabel`. */
export function coachSongLabel(count: number): string {
  return count > 1 ? `${COACH_SONG_LABEL} · 1 מתוך ${formatNumber(count)}` : COACH_SONG_LABEL;
}
/** The career table's heads of a coach: [short, full]. */
export const COACH_STAT = {
  percent: ["% נצ׳", "אחוז ניצחונות"],
  cleanSheets: ["רשת נקייה", "משחקים ברשת נקייה"],
  blocks: ["חס׳", "חסימות"],
  turnovers: ["אב׳", "איבודים"],
  fouls: ["עב׳", "עבירות"],
} as const satisfies Record<string, readonly [string, string]>;
export const FOR_HEAD = "זכות";
export const AGAINST_HEAD = "חובה";
/** The one game's result, in the strip of a coach of one game. */
export const ONE_RESULT_LABEL = "תוצאה";
export const COACH_MOMENT_LABEL = {
  debut: "הבכורה",
  wonDebut: "הבכורה והניצחון הראשון",
  biggest_win: "הניצחון הגדול",
  first_win: "הניצחון הראשון",
} as const;
export const COACH_TITLE_GAME_LABEL: Record<TitleName, string> = {
  championship: "משחק האליפות",
  promotion: "עליית ליגה",
  trophy: "זכייה בתואר",
};
/** The footnotes of a coach's team columns: what `*` and "–" say of them. */
export const COACH_BASKETBALL_NOTE =
  "אסיסטים, ריבאונדים, חסימות, חטיפות, איבודים ועבירות לא נרשמו בכל המשחקים. * מסמן סכום של מה שנרשם בלבד, וקו (–) נתון שנרשם בפחות ממחצית המשחקים.";
export const COACH_FOOTBALL_NOTE =
  "* בחלק מהמשחקים לא נרשמו הבישולים או הכרטיסים, והמספר הוא של מה שנרשם.";
export const BEST_GAMES_TITLE = "משחקי שיא";
export const BEST_STAT_LABEL = {
  scored: "נקודות זכות",
  conceded: "נקודות חובה",
  assists: "אסיסטים",
  rebounds: "ריבאונדים",
  blocks: "חסימות",
  steals: "חטיפות",
  turnovers: "איבודים",
} as const;
