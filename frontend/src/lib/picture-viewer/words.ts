import { formatNumber } from "@/lib/format";

export const GAME_BUTTON = "לעמוד המשחק";
export const VIEWER_CLOSE = "סגירה";
export const PREVIOUS_PICTURE = "התמונה הקודמת";
export const NEXT_PICTURE = "התמונה הבאה";
export const ZOOM_PICTURE = "הגדלת התמונה";

/** "2 מתוך 10" of a whole list; of a part of one, "שבדף" promises no more than the arrows reach.
 * Null: one picture has no count. `at` starts at 0. */
export function countText(at: number, total: number, partial: boolean): string | null {
  if (total < 2) return null;
  const text = `${formatNumber(at + 1)} מתוך ${formatNumber(total)}`;
  return partial ? `${text} שבדף` : text;
}
