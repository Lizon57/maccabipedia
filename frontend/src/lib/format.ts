/**
 * Display formats for dates, crowds and scores. Dates are split as strings and never go
 * through `Date`, whose UTC midnight can show the previous day in a local zone.
 */

const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const MONTHS = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
] as const;

// Sunday first, as the weekday formula below numbers them (0 = Sunday).
const WEEKDAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"] as const;

// Sakamoto's month offsets.
const SAKAMOTO = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4] as const;

type Ymd = { year: number; month: number; day: number };

function parse(isoDate: string): Ymd {
  const match = PLAIN_DATE.exec(isoDate);
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${isoDate}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`Not a real date: ${isoDate}`);
  }
  return { year, month, day };
}

function at<T>(table: readonly T[], index: number): T {
  const value = table[index];
  if (value === undefined) throw new Error(`No table entry at ${index}`);
  return value;
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeap(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** "1977-06-01" -> "1 ביוני 1977" (month with the ב prefix). */
export function hebrewDate(isoDate: string): string {
  const { year, month, day } = parse(isoDate);
  return `${day} ב${at(MONTHS, month - 1)} ${year}`;
}

/** "1977-06-01" -> "יום רביעי" (integer weekday formula, no `Date`). */
export function hebrewWeekday(isoDate: string): string {
  const { year, month, day } = parse(isoDate);
  const y = month < 3 ? year - 1 : year;
  const weekday =
    (y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) +
      at(SAKAMOTO, month - 1) +
      day) %
    7;
  return `יום ${at(WEEKDAYS, weekday)}`;
}

/** "1977-06-01" -> "יום רביעי, 1 ביוני 1977". */
export function hebrewFullDate(isoDate: string): string {
  return `${hebrewWeekday(isoDate)}, ${hebrewDate(isoDate)}`;
}

/** "1977-06-01" -> "01.06.1977". */
export function shortDate(isoDate: string): string {
  const { year, month, day } = parse(isoDate);
  return `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}`;
}

/** 30000 -> "30,000" (a fixed comma, not the browser's locale). */
export function formatCrowd(crowd: number): string {
  return String(crowd).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** `{ maccabi: 2, opponent: 1 }` -> "2:1": Maccabi first, as everywhere outside the hero. */
export function scoreText(score: { maccabi: number; opponent: number }): string {
  return `${score.maccabi}:${score.opponent}`;
}
