// How wide a goal label on the timeline is, as a conservative estimate (T15). The timeline's layout
// is computed on the server at a reference width, so it cannot measure the DOM: these constants
// were measured once in Assistant (700 weight, 15px; the score chip 800, 13px) and rounded UP; the
// weights drawn now are lighter (600 and 800), so a real label is never wider than its estimate
// and two labels the layout keeps apart never touch.
//
// Measured on 2026-12-21 against the 1,770 distinct goal scorers' surnames in the live wiki: the
// widest was 105.3px ("לא-ידוע2-אולבורג", 17 chars), the median 36px, the 99th percentile
// 70px. `NAME_PX_PER_CHAR * length + NAME_PX_BASE` is at or above every one of them (the slack
// is 0 to 100px, widest at the short, wide-lettered names). A letter is 3.9px (ו י ן) to
// 10.2px (ש).

/** Name width: `NAME_PX_PER_CHAR * characters + NAME_PX_BASE`. */
export const NAME_PX_PER_CHAR = 8;
export const NAME_PX_BASE = 8;

/** " (עצמי)" and " (פנדל)", with their space, measured 40.7px and 39.8px. */
export const OWN_GOAL_SUFFIX_PX = 42;
export const PENALTY_SUFFIX_PX = 42;

/** The minute with its prime: `MINUTE_PX_PER_DIGIT * digits + MINUTE_PX_BASE` ("0′" 10.5,
 * "45′" 18.3, "120′" 25.5; "*" 6.8 counts as one digit). */
export const MINUTE_PX_PER_DIGIT = 8;
export const MINUTE_PX_BASE = 4;

/** The score chip's text, `CHIP_PX_PER_DIGIT * digits + CHIP_PX_COLON`, plus its padding
 * ("0:1" 17.6, "10:0" 24.6, "12:12" 31.0); the chip's padding is 6px each side. */
export const CHIP_PX_PER_DIGIT = 7;
export const CHIP_PX_COLON = 6;
export const CHIP_PADDING_PX = 12;

/** The assist, a second line as wide as the label: the border and the padding, its 15px icon, a
 * gap, and the surname in 13px (measured at 500 weight, drawn at 400). Measured on 2026-12-24 against the 13,624 surnames of
 * the wiki's people: "Mumbru" (6 characters, 46.3px) is the widest for its length. */
export const ASSIST_FRAME_PX = 2 + 20 + 15 + 4;
export const ASSIST_PX_PER_CHAR = 6.5;
export const ASSIST_PX_BASE = 8;

/** Border 2 + padding 20 + the 8px gap between the name and the minute. */
export const LABEL_FRAME_PX = 2 + 20 + 8;
/** The gap and the chip's own width, added only when the label has a chip. */
export const CHIP_GAP_PX = 8;

export type LabelShape = {
  /** Characters of the printed surname. */
  nameLength: number;
  suffix: "own_goal" | "penalty" | null;
  /** Characters of the printed surname of who gave the assist, or null when it is not known. */
  assistLength: number | null;
  /** Digits of the printed minute (`*` counts as 1). */
  minuteDigits: number;
  /** Digits of the score chip's two numbers together, or null when the label has no chip. */
  chipDigits: number | null;
};

/** The width in px of one goal label: border, padding, name (+ suffix), minute and chip, or the
 * assist's line when that is wider. */
export function labelWidth(shape: LabelShape): number {
  const suffix =
    shape.suffix === "own_goal"
      ? OWN_GOAL_SUFFIX_PX
      : shape.suffix === "penalty"
        ? PENALTY_SUFFIX_PX
        : 0;
  const name = NAME_PX_PER_CHAR * shape.nameLength + NAME_PX_BASE + suffix;
  const minute = MINUTE_PX_PER_DIGIT * shape.minuteDigits + MINUTE_PX_BASE;
  const chip =
    shape.chipDigits === null
      ? 0
      : CHIP_GAP_PX + CHIP_PX_PER_DIGIT * shape.chipDigits + CHIP_PX_COLON + CHIP_PADDING_PX;
  const assist =
    shape.assistLength === null
      ? 0
      : ASSIST_FRAME_PX + ASSIST_PX_PER_CHAR * shape.assistLength + ASSIST_PX_BASE;
  return Math.max(LABEL_FRAME_PX + name + minute + chip, assist);
}
