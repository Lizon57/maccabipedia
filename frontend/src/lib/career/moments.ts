// The "high points" of a career (T92), as data: games on a line, each one stop. The words of a
// stop are the page's (`lib/player/moments.ts`, `lib/coach/moments.ts`).

/** A piece of a stop's label: a number is isolated and read left to right; a `*` stands after it,
 * outside, as in the tables (`cell-text.tsx`). */
export type LabelPart = { kind: "text" | "number"; text: string };

export type MomentStop = {
  key: number;
  href: string | null;
  year: string;
  label: LabelPart[];
  /** "3:0", with "(ט׳)" or "(בפנ׳)" when the score alone does not tell how; null: none known. */
  score: string | null;
  decided: string | null;
  opponent: string;
  date: string;
  competition: string;
  /** The one small line under it, when there is something to add. */
  line: string | null;
};

export type MomentsModel = { title: string; stops: MomentStop[]; note: string | null };
