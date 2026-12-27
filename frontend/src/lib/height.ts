// A player's height as the site writes it, "1.80 מ׳": one rule for every page that shows it.
import { METRES_SUFFIX } from "./labels";

export type HeightView = { value: string; unit: string };

/** `value` is digits only, to be read left to right (`<bdi>`); null when unknown. */
export function heightView(cm: number | null): HeightView | null {
  if (cm === null) return null;
  const value = `${Math.floor(cm / 100)}.${String(cm % 100).padStart(2, "0")}`;
  return { value, unit: METRES_SUFFIX };
}
