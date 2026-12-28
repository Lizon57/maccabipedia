// The season numbers (T79) as data: the API's `SeasonNumbers` into what each tab draws, a balance
// card, cards of two bars, a box with the rest, and the notes under them. Every rule of the unknown is
// the API's (a total is null when under half of the games record it); this file only words them.
// Pure, so the page and the tests share it.
import type { NumbersKind, SeasonNumber, SeasonNumbers, Sport } from "../api/types";
import { fixed1, formatNumber, percent } from "../format";
import { kindLabel, repeatsAll, type TabKind } from "../kinds";
import {
  NUMBERS_BALANCE,
  NUMBERS_CELL,
  NUMBERS_DRAWS,
  NUMBERS_LOSSES,
  NUMBERS_NOTE_NAME,
  NUMBERS_PER_GAME,
  NUMBERS_RATIO,
  NUMBERS_TITLE,
  NUMBERS_WINS,
  numbersFewNote,
  numbersNeverNote,
  numbersPartialNote,
  numbersSparseNote,
  numbersUnknownResultNote,
} from "../labels";

export type BalancePart = {
  key: "win" | "draw" | "loss";
  label: string;
  count: string;
  /** "49%"; null for a result with no game (it has no part in the bar either). */
  share: string | null;
  /** The part's size in the bar: its games. */
  grow: number;
};

export type BalanceModel = {
  title: string;
  /** The games count, as the card says it (the number apart from its word, for the bold). */
  games: number;
  parts: BalancePart[];
  /** Games with no known result: the bar's empty track, in the same scale. */
  unknown: number;
  /** A mark at half of the games, as on football's shared bar: basketball and volleyball, where
   * a draw is rare or never. */
  half: boolean;
};

export type RatioLine = {
  label: string;
  /** The total, with its `*` when only some of the games record it. */
  value: string;
  /** "1.8 למשחק". */
  perGame: string | null;
  /** The bar's fill, a whole number of percent of the longer line; null for a total of 0, which
   * has no fill (a small total above 0 keeps a least width in the CSS). */
  fill: number | null;
};

export type RatioModel = { key: string; title: string; lines: [RatioLine, RatioLine] };

export type CellModel = {
  key: string;
  label: string;
  /** A card icon in front of the label. */
  card: "yellow-card" | "red-card" | null;
  /** The total, `*` included; null: not enough data ("–"). */
  value: string | null;
  /** "26%" or "2.4 למשחק"; null when there is nothing to say (an empty total). */
  sub: string | null;
};

export type NumbersKindModel = {
  kind: TabKind;
  label: string;
  /** The panel's id, and so its `#` address. */
  panelId: string;
  balance: BalanceModel;
  ratios: RatioModel[];
  /** The box with the rest; empty: none (nothing in it is known in this tab, or it has no cell). */
  cells: CellModel[];
  /** Football: the ratio is one bar shared by both sides, not two on one scale. */
  oneBar: boolean;
  notes: string[];
};

export type NumbersModel = {
  title: string;
  kinds: NumbersKindModel[];
  /** False: one kind to show, so no tab list (it would repeat "all"). */
  tabs: boolean;
};

const NO_BOX = new Set(["score", "points"]);
/** Under this many official games a season's numbers say nothing (one defeat: "0%" and a bar). */
const MIN_GAMES = 3;

/** An average from the API (a float) as one decimal, half rounded up: through whole millionths, so
 * `fixed1`'s integers do the rounding and 38.25 reads 38.3. */
export function perGameText(average: number | null): string | null {
  if (average === null) return null;
  const scaled = 1_000_000;
  const text = fixed1(Math.round(average * scaled), scaled);
  return text === null ? null : `${text} ${NUMBERS_PER_GAME}`;
}

function sharePart(
  key: BalancePart["key"],
  label: string,
  count: number,
  games: number,
): BalancePart {
  return {
    key,
    label,
    count: formatNumber(count),
    share: count > 0 ? `${percent(count, games)}%` : null,
    grow: count,
  };
}

function balanceOf(kind: NumbersKind, sport: Sport): BalanceModel {
  const parts = [sharePart("win", NUMBERS_WINS, kind.wins, kind.games)];
  if (kind.draws !== null) parts.push(sharePart("draw", NUMBERS_DRAWS, kind.draws, kind.games));
  parts.push(sharePart("loss", NUMBERS_LOSSES, kind.losses, kind.games));
  return {
    title: NUMBERS_BALANCE,
    games: kind.games,
    parts,
    unknown: kind.no_result,
    half: sport !== "football",
  };
}

function find(kind: NumbersKind, name: string): SeasonNumber | undefined {
  return kind.numbers.find((item) => item.name === name);
}

function ratioOf(
  key: string,
  words: { title: string; for: string; against: string },
  item: SeasonNumber | undefined,
  games: number,
): RatioModel | null {
  if (item === undefined || item.total === null || item.against === null) return null;
  const longest = Math.max(item.total, item.against);
  const fill = (value: number) => (value === 0 ? null : Math.round((100 * value) / longest));
  // The score counts every game with a score (the page says how many have none): no star.
  const star = key === "points" && item.recorded < games ? "*" : "";
  return {
    key,
    title: words.title,
    lines: [
      {
        label: words.for,
        value: formatNumber(item.total) + star,
        perGame: item.total === 0 ? null : perGameText(item.average),
        fill: fill(item.total),
      },
      {
        label: words.against,
        value: formatNumber(item.against) + star,
        perGame: item.against === 0 ? null : perGameText(item.against_average),
        fill: fill(item.against),
      },
    ],
  };
}

function cellOf(item: SeasonNumber, games: number): CellModel {
  const card: CellModel["card"] =
    item.name === "yellow" ? "yellow-card" : item.name === "red" ? "red-card" : null;
  const base = { key: item.name, label: NUMBERS_CELL[item.name] ?? item.name, card };
  if (item.total === null) return { ...base, value: null, sub: null };
  const star = item.name !== "clean_sheets" && item.recorded < games ? "*" : "";
  let sub: string | null = null;
  if (item.total > 0) {
    sub =
      item.name === "clean_sheets" ? `${percent(item.total, games)}%` : perGameText(item.average);
  }
  return { ...base, value: `${formatNumber(item.total)}${star}`, sub };
}

/** "אסיסטים, ריבאונדים": the notes' names, each once, in the order they came. */
function named(names: readonly string[]): string[] {
  return [...new Set(names.map((name) => NUMBERS_NOTE_NAME[name] ?? name))];
}

function notesOf(
  kind: NumbersKind,
  box: readonly SeasonNumber[],
  cells: readonly CellModel[],
  ratio: SeasonNumber | undefined,
  data: SeasonNumbers,
  anyStat: boolean,
): string[] {
  const notes: string[] = [];
  // A total over only some of the games: a line for each count, the stars it explains.
  const stars = new Map<number, string[]>();
  for (const item of kind.numbers) {
    if (item.name === "score" || item.name === "clean_sheets") continue;
    if (item.total === null || item.recorded >= kind.games) continue;
    stars.set(item.recorded, [...(stars.get(item.recorded) ?? []), item.name]);
  }
  for (const [recorded, names] of stars) {
    notes.push(numbersPartialNote(named(names), recorded, kind.games));
  }
  // Too few games to show: the box keeps a "–" in its cell, or the whole box is left out.
  const few = [...box, ...(ratio === undefined ? [] : [ratio])].filter(
    (item) => item.total === null,
  );
  if (few.length > 0) {
    const dash = cells.some((cell) => cell.value !== null);
    notes.push(numbersFewNote(named(few.map((item) => item.name)), dash));
  }
  // A season that leaves every stat out says nothing about them (only the score is left).
  if (anyStat && data.unrecorded.length > 0) notes.push(numbersNeverNote(named(data.unrecorded)));
  if (anyStat && data.sparse.length > 0) notes.push(numbersSparseNote(named(data.sparse)));
  if (kind.no_result > 0) notes.push(numbersUnknownResultNote(kind.no_result));
  return notes;
}

function kindModel(
  data: SeasonNumbers,
  kind: NumbersKind,
  sport: Sport,
  prefix: string,
): NumbersKindModel {
  const score = find(kind, "score");
  const points = find(kind, "points");
  const box = kind.numbers.filter((item) => !NO_BOX.has(item.name));
  const cells = box.map((item) => cellOf(item, kind.games));
  const ratios = [
    ratioOf(
      "score",
      sport === "football"
        ? NUMBERS_RATIO.goals
        : sport === "basketball"
          ? NUMBERS_RATIO.points
          : NUMBERS_RATIO.sets,
      score,
      kind.games,
    ),
    ratioOf("points", NUMBERS_RATIO.points, points, kind.games),
  ].filter((ratio): ratio is RatioModel => ratio !== null);
  // The whole box is "–": left out of this tab, and the note says so.
  const shown = cells.some((cell) => cell.value !== null) ? cells : [];
  return {
    kind: kind.kind,
    label: kindLabel(kind.kind),
    panelId: `${prefix}-${kind.kind}`,
    balance: balanceOf(kind, sport),
    ratios,
    cells: shown,
    oneBar: sport === "football",
    notes: notesOf(kind, box, shown, points, data, box.length > 0 || points !== undefined),
  };
}

/** The numbers to show, or null when the season has under `MIN_GAMES` official games (no section and
 * no entry in the contents then; the first of the API's kinds counts them all). ``prefix``
 * starts the ids of the panels. */
export function numbersModel(
  data: SeasonNumbers | null,
  sport: Sport,
  prefix: string,
): NumbersModel | null {
  if (data === null || (data.kinds[0]?.games ?? 0) < MIN_GAMES) return null;
  const kinds = data.kinds.map((kind) => kindModel(data, kind, sport, prefix));
  const [all] = kinds;
  if (all === undefined) return null;
  const repeats = repeatsAll(data.kinds);
  return { title: NUMBERS_TITLE, kinds: repeats ? [all] : kinds, tabs: !repeats };
}
