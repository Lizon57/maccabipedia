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

// One formatter for the site: a fixed locale, never the browser's, so server and browser agree.
const NUMBER = new Intl.NumberFormat("en-US");

/** 30000 -> "30,000": every count shown to the reader; never a year, an ID or a shirt number. */
export function formatNumber(value: number): string {
  return NUMBER.format(value);
}

/** `{ maccabi: 2, opponent: 1 }` -> "2:1": Maccabi first, as everywhere outside the hero. */
export function scoreText(score: { maccabi: number; opponent: number }): string {
  return `${score.maccabi}:${score.opponent}`;
}

/**
 * The months of a season, from its first to its last game (ISO dates, no `Date`):
 * "ספטמבר 1976 – יוני 1977", "מרץ – נובמבר 1937" (same year), "מאי 1937" (same month).
 */
export function monthSpan(first: string, last: string): string {
  const a = parse(first);
  const b = parse(last);
  const start = at(MONTHS, a.month - 1);
  const end = at(MONTHS, b.month - 1);
  if (a.year === b.year) {
    return a.month === b.month ? `${start} ${a.year}` : `${start} – ${end} ${a.year}`;
  }
  return `${start} ${a.year} – ${end} ${b.year}`;
}

/** `part` of `whole` as a whole number, half rounded up (21 of 35 -> 60). 0 when `whole` is 0. */
export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.floor((part * 200 + whole) / (2 * whole));
}

// num / den in hundredths, by integers, half rounded away from zero (as the wiki's #expr).
function hundredths(num: number, den: number): number {
  return Math.floor((Math.abs(num) * 200 + den) / (2 * den));
}

function twoDecimals(hundredthsValue: number): string {
  const whole = Math.floor(hundredthsValue / 100);
  return `${whole}.${String(hundredthsValue % 100).padStart(2, "0")}`;
}

/**
 * `num / den` with two decimals ("94.95"), by integer arithmetic, never `toFixed` on a float
 * (1.005 would give 1.00). `null` when `den` is 0 (the page shows "–"). `num` must be >= 0.
 */
export function fixed2(num: number, den: number): string | null {
  if (den <= 0) return null;
  if (num < 0) throw new RangeError(`fixed2 needs a non-negative numerator: ${num}`);
  return twoDecimals(hundredths(num, den));
}

/**
 * `num / den` with one decimal ("7.2"), by integer arithmetic like `fixed2` (points per game on
 * the player page). `null` when `den` is 0. `num` must be >= 0.
 */
export function fixed1(num: number, den: number): string | null {
  if (den <= 0) return null;
  if (num < 0) throw new RangeError(`fixed1 needs a non-negative numerator: ${num}`);
  return oneDecimal(tenths(num, den));
}

// num / den in tenths, by integers, half rounded away from zero.
function tenths(num: number, den: number): number {
  return Math.floor((Math.abs(num) * 20 + den) / (2 * den));
}

function oneDecimal(tenthsValue: number): string {
  return `${Math.floor(tenthsValue / 10)}.${tenthsValue % 10}`;
}

/** Like `fixed1`, with the sign kept: "+18.5", "−3.1" (U+2212), "0.0". */
export function signedFixed1(num: number, den: number): string | null {
  if (den <= 0) return null;
  const value = tenths(num, den);
  if (value === 0) return "0.0";
  return `${num < 0 ? "\u2212" : "+"}${oneDecimal(value)}`;
}

/** "2021-07-22" -> "07.2021": a coach's dates on a phone. */
export function monthYear(isoDate: string): string {
  const { year, month } = parse(isoDate);
  return `${String(month).padStart(2, "0")}.${year}`;
}
