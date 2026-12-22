// The period strip "מהלך המשחק" of basketball and volleyball as data (T15): per quarter, half,
// overtime or set its score, bar lengths, the running score and the lead chip.
import type { Boxscore, BoxscorePeriod, Sport } from "../api/types";
import { scoreText } from "../format";

export type PeriodSport = Extract<Sport, "basketball" | "volleyball">;

export type LeadTone = "ahead" | "behind" | "level";

export type LeadChipModel = {
  tone: LeadTone;
  /** The running score after the period, Maccabi first: points in basketball, sets in volleyball.
   * Null for a golden set: it is outside the game's count and has no chip, only its winner. */
  scoreText: string | null;
  /** "יתרון 9", "פיגור 10", "שוויון"; volleyball "מכבי מובילה", "בפיגור", "שוויון". */
  text: string;
  /** Volleyball's "מכבי " prefix, dropped on phones (the rows are narrow there); "" otherwise. */
  textPrefix: string;
};

export type PeriodCard = {
  key: string;
  /** "רבע 1", "מחצית 2", "הארכה 1", "מערכה 3", "מערכת זהב". */
  label: string;
  maccabi: number;
  opponent: number;
  /** "17:27", Maccabi first. */
  scoreText: string;
  /** Bar lengths, 0-100, scaled to the game's highest period score of either team. */
  maccabiShare: number;
  opponentShare: number;
  /** Volleyball: Maccabi won the set (light yellow card). Basketball: always false. */
  won: boolean;
  /** "אחרי הרבע", "במערכות". */
  afterLabel: string;
  lead: LeadChipModel;
};

export type PeriodsModel = {
  sport: PeriodSport;
  cards: PeriodCard[];
  maccabiName: string;
  opponentName: string;
  /** The legend's last line, after the two team swatches. */
  legendNote: string;
  /** The list's accessible name. */
  listLabel: string;
};

const LABEL: Record<BoxscorePeriod["kind"], string> = {
  quarter: "רבע",
  half: "מחצית",
  overtime: "הארכה",
  set: "מערכה",
  golden_set: "מערכת זהב",
};

const AFTER: Record<BoxscorePeriod["kind"], string> = {
  quarter: "אחרי הרבע",
  half: "אחרי המחצית",
  overtime: "אחרי ההארכה",
  set: "במערכות",
  golden_set: "במערכות",
};

const NOTE: Record<PeriodSport, { legendNote: string; listLabel: string }> = {
  basketball: {
    legendNote: "התוצאה המצטברת בצהוב כשמכבי מובילה, בכחול כשהיא בפיגור",
    listLabel: "תוצאות לפי חלקי המשחק",
  },
  volleyball: {
    legendNote: "מערכה שמכבי ניצחה ברקע צהוב · מצב המערכות בצהוב כשמכבי מובילה, בכחול כשהיא בפיגור",
    listLabel: "תוצאות לפי מערכות",
  },
};

function labelOf(period: BoxscorePeriod): string {
  return period.kind === "golden_set" ? LABEL.golden_set : `${LABEL[period.kind]} ${period.number}`;
}

/** The share of the highest value, one decimal ("42.5"), so the bars are exact. */
function share(value: number, max: number): number {
  return max <= 0 ? 0 : Math.round((value / max) * 1000) / 10;
}

/** A golden set decides a two-leg tie, not the match: the sets count never changes, so its cell
 * names the winner instead of showing a count. */
function goldenLead(maccabi: number, opponent: number): LeadChipModel {
  const maccabiWon = maccabi > opponent;
  return {
    tone: maccabiWon ? "ahead" : "behind",
    scoreText: null,
    text: maccabiWon ? "מכבי ניצחה" : "היריבה ניצחה",
    textPrefix: "",
  };
}

function lead(sport: PeriodSport, maccabi: number, opponent: number): LeadChipModel {
  const diff = maccabi - opponent;
  const tone: LeadTone = diff > 0 ? "ahead" : diff < 0 ? "behind" : "level";
  const score = scoreText({ maccabi, opponent });
  if (sport === "basketball") {
    const text =
      tone === "ahead" ? `יתרון ${diff}` : tone === "behind" ? `פיגור ${-diff}` : "שוויון";
    return { tone, scoreText: score, text, textPrefix: "" };
  }
  if (tone === "ahead") return { tone, scoreText: score, text: "מובילה", textPrefix: "מכבי " };
  return { tone, scoreText: score, text: tone === "behind" ? "בפיגור" : "שוויון", textPrefix: "" };
}

/** The periods of a basketball or volleyball game, in order; null when the API has none (the
 * strip is then not drawn: the periods are written only when every one is known and adds up). */
export function buildPeriods(
  boxscore: Boxscore,
  sport: PeriodSport,
  names: { maccabi: string; opponent: string },
): PeriodsModel | null {
  if (boxscore.periods.length === 0) return null;
  const max = Math.max(...boxscore.periods.flatMap((p) => [p.maccabi, p.opponent]));
  let runMaccabi = 0;
  let runOpponent = 0;
  const cards = boxscore.periods.map((p): PeriodCard => {
    if (sport === "basketball") {
      runMaccabi += p.maccabi;
      runOpponent += p.opponent;
    } else if (p.kind !== "golden_set") {
      if (p.maccabi > p.opponent) runMaccabi += 1;
      if (p.opponent > p.maccabi) runOpponent += 1;
    }
    return {
      key: `${p.kind}-${p.number}`,
      label: labelOf(p),
      maccabi: p.maccabi,
      opponent: p.opponent,
      scoreText: scoreText(p),
      maccabiShare: share(p.maccabi, max),
      opponentShare: share(p.opponent, max),
      won: sport === "volleyball" && p.maccabi > p.opponent,
      afterLabel: AFTER[p.kind],
      lead:
        p.kind === "golden_set"
          ? goldenLead(p.maccabi, p.opponent)
          : lead(sport, runMaccabi, runOpponent),
    };
  });
  return {
    sport,
    cards,
    maccabiName: names.maccabi,
    opponentName: names.opponent,
    ...NOTE[sport],
  };
}
