// The words of the game search (T13): the sentence that says what is chosen, the "+" words and the
// choices in the box. Pure: the server's page and the box in the browser use it.
import type { Sport } from "../api/types";
import { formatNumber } from "../format";
import { gamesText, HOME_AWAY_LABEL, RESULT_LABEL, SPORT_LABEL } from "../labels";
import type { GameFilter, GamesFilters, NamedFilter } from "./address";

export const SEARCH_TITLE = "חיפוש משחקים";
export const BOX_LABEL = "החיפוש";
export const ADD_LABEL = "הוספת תנאי";
export const MORE_WORDS = "עוד";
export const SPORT_QUESTION = "איזה ענף?";
export const ALL_GAMES = "כל המשחקים";
export const OFFICIAL_WORD = "הרשמיים";
export const OFFICIAL_ONLY = "רשמיים בלבד";
export const WITH_FRIENDLIES = "גם משחקי ידידות";
export const CLEAR = "ניקוי";
export const TAKE_OFF = "הסרה מהמשפט";
export const CLOSE_CHOICES = "סגירה";
export const LONG_LOADING = "טוענים את הרשימה…";
export const LONG_FAILED = "הרשימה לא נטענה";
export const LONG_RETRY = "לנסות שוב";
export const NONE_FOUND_IN_LIST = "אין משחקים כאלה עם שאר התנאים";
export const WAIT_TEXT = "מחפשים משחקים…";
export const FAIL_TITLE = "חיפוש המשחקים לא נטען";
export const NONE_TITLE = "אין משחקים שמתאימים לסינון";
export const NONE_CLEAR = "ניקוי הסינון";
export const FULL_TEXT = "מוצגים 300 המשחקים הראשונים. הוסיפו תנאי כדי להגיע לשאר.";
export const GAMES_SECTION = "המשחקים";
export const SORT_LABEL = "סדר";
export const SORT_OPTIONS = [
  { value: "", label: "מהחדש לישן" },
  { value: "old", label: "מהישן לחדש" },
  { value: "win", label: "הניצחון הגדול קודם" },
  { value: "loss", label: "ההפסד הגדול קודם" },
] as const;
export const RECORD_LABEL = "המאזן";
export const FACTS_LABEL = { first: "הראשון", last: "האחרון", biggest: "הניצחון הגדול" } as const;

/** "עוד 30 מתוך 223". */
export const moreGamesText = (step: number, left: number): string =>
  `${MORE_WORDS} ${formatNumber(Math.min(step, left))} מתוך ${formatNumber(left)}`;
export const foundText = (count: number): string => gamesText(count);

const isHall = (sport: Sport) => sport !== "football";

/** The "+" word of each filter; `competition` stands for the kind too. */
export function addWord(name: Exclude<GameFilter, "kind">, sport: Sport): string {
  const words = {
    opponent: "יריבה",
    competition: "מפעל",
    result: "תוצאה",
    place: "איפה",
    season: "עונה",
    stage: "שלב",
    decade: "עשור",
    venue: isHall(sport) ? "אולם" : "אצטדיון",
    coach: "מאמן",
    margin: "הפרש",
  };
  return words[name];
}

/** The question over a filter's choices. */
export function questionOf(name: Exclude<GameFilter, "kind">, sport: Sport): string {
  const questions = {
    opponent: "נגד מי?",
    competition: "באיזה מפעל?",
    place: "איפה?",
    result: "איך זה נגמר?",
    season: "באיזו עונה?",
    stage: "באיזה שלב?",
    decade: "באיזה עשור?",
    venue: isHall(sport) ? "באיזה אולם?" : "באיזה אצטדיון?",
    coach: "מי אימן?",
    margin: "באיזה הפרש?",
  };
  return questions[name];
}

/** The search box over a long list; seasons are few enough to have none. */
export function findLabel(name: Exclude<NamedFilter, "season">, sport: Sport): string {
  return `חיפוש ${addWord(name, sport)}`;
}

const KIND_WORDS: Record<string, readonly [choice: string, sentence: string]> = {
  league: ["ליגה", "בליגה"],
  cup: ["גביע המדינה", "בגביע המדינה"],
  international: ["בינלאומי", "במפעלים בינלאומיים"],
  other: ["מפעלים אחרים", "במפעלים אחרים"],
};
const STAGE_WORDS: Record<string, readonly [string, string]> = {
  final: ["גמר", "בגמר"],
  semi: ["חצי גמר", "בשלב חצי הגמר"],
  quarter: ["רבע גמר", "בשלב רבע הגמר"],
  last16: ["שמינית גמר", "בשלב שמינית הגמר"],
};
const PLACE_WORDS: Record<string, string> = {
  home: "בבית",
  away: "בחוץ",
  neutral: "במגרש נייטרלי",
  radius: "ברדיוס",
};
const RESULT_WORDS: Record<string, string> = {
  win: "שנגמרו בניצחון",
  draw: "שנגמרו בתיקו",
  loss: "שנגמרו בהפסד",
};
/** By `domain/rules.py`'s margins. */
const MARGIN_WORDS: Record<Sport, Record<string, string>> = {
  football: { close: "שער אחד", big: "3 שערים ומעלה", huge: "5 שערים ומעלה" },
  basketball: { close: "עד 5 נקודות", big: "20 נקודות ומעלה", huge: "30 נקודות ומעלה" },
  volleyball: { close: "מערכה אחת", big: "3 מערכות" },
};

/** "שנות ה־90", "שנות ה־2000". */
export function decadeText(value: string): string {
  return `שנות ה־${value.startsWith("19") ? value.slice(2) : value}`;
}

/** What a value of a short filter is called in the box. */
export function choiceLabel(name: GameFilter, value: string, sport: Sport): string {
  switch (name) {
    case "kind":
      return KIND_WORDS[value]?.[0] ?? value;
    case "stage":
      return STAGE_WORDS[value]?.[0] ?? value;
    case "place":
      return HOME_AWAY_LABEL[value as keyof typeof HOME_AWAY_LABEL] ?? value;
    case "result":
      return RESULT_LABEL[value as keyof typeof RESULT_LABEL] ?? value;
    case "margin":
      return MARGIN_WORDS[sport][value] ?? value;
    case "decade":
      return decadeText(value);
    default:
      return value;
  }
}

/** The first words whose "ה" is the article. Any other keeps it: "הרצליה", "הדר יוסף", "היכל". */
const WITH_ARTICLE =
  /^ה(?=(?:גביע|ליגה|סופרקאפ|היכל|אצטדיון|איצטדיון|ארנה|מגרש|מרכז|פארק|כפר|קריה|קולוסיאוס|קונכיה|קונכייה|גורן|יובל|בנים)(?: |$))/;

/** "ב" before a name: "בליגת העל", "בליגה הארצית" (the article goes into the letter), "ב־CEV CUP". */
export function inName(name: string): string {
  if (/^[A-Za-z0-9]/.test(name)) return `ב־${name}`;
  return `ב${name.replace(WITH_ARTICLE, "")}`;
}

/** The names of the chosen things the address gives only as an ID or a slug. */
export type Names = Partial<Record<NamedFilter, string | null>>;

/** A chosen part of the sentence: the blue words, and the plain word before them. */
export type Part = { name: GameFilter | "sport"; before: string; word: string };

/** The sentence's order, after the branch: who, what, where, how, when. */
const ORDER: readonly GameFilter[] = [
  "opponent",
  "competition",
  "kind",
  "stage",
  "place",
  "venue",
  "result",
  "margin",
  "season",
  "decade",
  "coach",
];

function wordOf(name: GameFilter, value: string, names: Names, sport: Sport): string | null {
  switch (name) {
    case "opponent":
      return names.opponent ?? null;
    case "competition": {
      const found = names.competition;
      if (!found) return null;
      return found === "ידידות" ? "במשחקי ידידות" : inName(found);
    }
    case "venue":
      return names.venue ? inName(names.venue) : null;
    case "season":
      return names.season ? `בעונת ${names.season}` : null;
    case "coach":
      return names.coach ? `כשהמאמן היה ${names.coach}` : null;
    case "kind":
      return KIND_WORDS[value]?.[1] ?? null;
    case "stage":
      return STAGE_WORDS[value]?.[1] ?? null;
    case "place":
      return PLACE_WORDS[value] ?? null;
    case "result":
      return RESULT_WORDS[value] ?? null;
    case "decade":
      return `ב${decadeText(value)}`;
    case "margin": {
      const words = MARGIN_WORDS[sport][value];
      return words === undefined ? null : `בהפרש ${words}`;
    }
  }
}

/** The parts the sentence says: the branch, then what is chosen and has its name. */
export function sentenceParts(filters: GamesFilters, names: Names): Part[] {
  const parts: Part[] = [{ name: "sport", before: "", word: `ב${SPORT_LABEL[filters.sport]}` }];
  for (const name of ORDER) {
    if (filters[name] === "") continue;
    const word = wordOf(name, filters[name], names, filters.sport);
    if (word !== null) parts.push({ name, before: name === "opponent" ? "נגד" : "", word });
  }
  return parts;
}
