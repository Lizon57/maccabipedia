// Today's date in Israel, worked out in one place (T29, D116). A page asks once and passes the
// string down, so everything on it agrees; `ageOn` is pure. No `Date` object: a plain date
// string is split, never parsed into a local zone.

const ISRAEL = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Israel as `YYYY-MM-DD`. `nowMs` is for tests (a time in ms since 1970). */
export function israelToday(nowMs: number = Date.now()): string {
  const part = (type: string): string => {
    const found = ISRAEL.formatToParts(nowMs).find((p) => p.type === type);
    if (found === undefined) throw new Error(`No ${type} in the Israel date`);
    return found.value;
  };
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const FULL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The age in whole years on `today`, both `YYYY-MM-DD`. `null` when `birth` is not an exact date
 * (the data keeps only the year when the day is unknown) or the birthday is in the future.
 */
export function ageOn(birth: string, today: string): number | null {
  const b = FULL_DATE.exec(birth);
  const t = FULL_DATE.exec(today);
  if (b === null || t === null) return null;
  const [by, bm, bd] = [Number(b[1]), Number(b[2]), Number(b[3])];
  const [ty, tm, td] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const age = ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
  return age < 0 ? null : age;
}
