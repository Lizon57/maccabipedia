const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * "1976-12-09" -> "09/12/1976". Splits the string: never goes through `Date`, whose
 * UTC midnight can show the previous day in a local zone.
 */
export function formatDate(isoDate: string): string {
  const match = PLAIN_DATE.exec(isoDate);
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${isoDate}`);
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}
