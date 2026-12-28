import { describe, expect, it } from "vitest";
import type { NumbersKind, SeasonNumber, SeasonNumbers, Sport } from "../api/types";
import { numbersModel, perGameText } from "./numbers";

/** A number: ``recorded`` of the kind's games, a total (null: too few games) and per game. */
function num(
  name: SeasonNumber["name"],
  recorded: number,
  total: number | null,
  average: number | null = null,
  against: number | null = null,
  againstAverage: number | null = null,
): SeasonNumber {
  return { name, recorded, total, average, against, against_average: againstAverage };
}

function kind(over: Partial<NumbersKind> & Pick<NumbersKind, "numbers">): NumbersKind {
  return {
    kind: "all",
    games: 10,
    wins: 5,
    draws: 3,
    losses: 2,
    no_result: 0,
    ...over,
  };
}

function season(kinds: NumbersKind[], over: Partial<SeasonNumbers> = {}): SeasonNumbers {
  return { kinds, unrecorded: [], sparse: [], ...over };
}

const SCORE = num("score", 10, 18, 1.8, 8, 0.8);
const model = (data: SeasonNumbers, sport: Sport = "football") => {
  const found = numbersModel(data, sport, "numbers");
  if (found === null) throw new Error("expected a model");
  return found;
};
const first = (data: SeasonNumbers, sport: Sport = "football") => {
  const [one] = model(data, sport).kinds;
  if (one === undefined) throw new Error("expected a kind");
  return one;
};

describe("perGameText", () => {
  it("is one decimal, a half rounded up, and null with no number", () => {
    expect(perGameText(38.25)).toBe("38.3 למשחק");
    expect(perGameText(1.7777777777777777)).toBe("1.8 למשחק");
    expect(perGameText(0)).toBe("0.0 למשחק");
    expect(perGameText(null)).toBeNull();
  });
});

describe("the balance", () => {
  it("has a part per result with its share, and keeps a result of 0 games without a part or a share", () => {
    const { balance } = first(season([kind({ draws: 0, wins: 6, losses: 4, numbers: [SCORE] })]));
    expect(balance.games).toBe(10);
    expect(balance.parts.map((part) => [part.key, part.count, part.share, part.grow])).toEqual([
      ["win", "6", "60%", 6],
      ["draw", "0", null, 0],
      ["loss", "4", "40%", 4],
    ]);
  });

  it("shows the draws only when the API sends them", () => {
    const { balance } = first(season([kind({ draws: null, numbers: [SCORE] })], {}), "volleyball");
    expect(balance.parts.map((part) => part.key)).toEqual(["win", "loss"]);
  });

  it("leaves the games with no result as the empty track and says how many", () => {
    const found = first(
      season([kind({ no_result: 2, wins: 4, draws: 2, losses: 2, numbers: [SCORE] })]),
    );
    expect(found.balance.unknown).toBe(2);
    expect(found.notes).toEqual(["תוצאה לא ידועה: 2 משחקים"]);
    const one = first(
      season([kind({ no_result: 1, wins: 4, draws: 3, losses: 2, numbers: [SCORE] })]),
    );
    expect(one.notes).toEqual(["תוצאה לא ידועה: משחק אחד"]);
  });

  it("writes the share of each result alone, so they may not add up to 100", () => {
    const { balance } = first(
      season([kind({ games: 3, wins: 1, draws: 1, losses: 1, numbers: [SCORE] })]),
    );
    expect(balance.parts.map((part) => part.share)).toEqual(["33%", "33%", "33%"]);
  });
});

describe("the cards of two bars", () => {
  it("scales the two lines to the longer one, and gives the totals with a comma", () => {
    const score = num("score", 10, 1355, 135.5, 700, 70);
    const [ratio] = first(season([kind({ numbers: [score] })]), "basketball").ratios;
    expect(ratio?.title).toBe("יחס נקודות");
    expect(ratio?.lines.map((line) => [line.label, line.value, line.perGame, line.fill])).toEqual([
      ["נקודות זכות", "1,355", "135.5 למשחק", 100],
      ["נקודות חובה", "700", "70.0 למשחק", 52],
    ]);
  });

  it("is goals in football and sets in volleyball, which also has a card of points", () => {
    expect(first(season([kind({ numbers: [SCORE] })])).ratios[0]?.title).toBe("יחס שערים");
    const volley = first(
      season([kind({ draws: null, numbers: [SCORE, num("points", 8, 700, 87.5, 650, 81.25)] })]),
      "volleyball",
    );
    expect(volley.ratios.map((ratio) => ratio.title)).toEqual(["יחס מערכות", "יחס נקודות"]);
    // 8 of 10 games: the star on both lines
    expect(volley.ratios[1]?.lines.map((line) => line.value)).toEqual(["700*", "650*"]);
  });
});

describe("a total of 0 in a card of two bars", () => {
  it("has no fill and no per game figure, and a small total above 0 keeps its fill", () => {
    const [ratio] = first(season([kind({ numbers: [num("score", 3, 12, 4, 0, 0)] })])).ratios;
    expect(ratio?.lines.map((line) => [line.value, line.perGame, line.fill])).toEqual([
      ["12", "4.0 למשחק", 100],
      ["0", null, null],
    ]);
    const [tiny] = first(season([kind({ numbers: [num("score", 3, 5000, 1666, 1, 0.3)] })])).ratios;
    expect(tiny?.lines[1]?.fill).toBe(0); // rounds to 0%, still a line: the CSS gives it a least width
  });
});

describe("the box with the rest", () => {
  const cards = [num("clean_sheets", 10, 4), num("yellow", 10, 22, 2.2), num("red", 10, 0, 0)];

  it("has a cell each: a share for clean sheets, a per game for cards, a real 0 without a sub", () => {
    const { cells } = first(season([kind({ numbers: [SCORE, ...cards] })]));
    expect(cells.map((cell) => [cell.label, cell.value, cell.sub, cell.card])).toEqual([
      ["שער נקי", "4", "40%", null],
      ["צהובים", "22", "2.2 למשחק", "yellow-card"],
      ["אדומים", "0", null, "red-card"],
    ]);
  });

  it("marks a total over some of the games with a star, and says so once for the cards", () => {
    const partial = [num("clean_sheets", 10, 4), num("yellow", 9, 22, 2.4), num("red", 9, 1, 0.1)];
    const found = first(season([kind({ numbers: [SCORE, ...partial] })]));
    expect(found.cells.map((cell) => cell.value)).toEqual(["4", "22*", "1*"]);
    expect(found.notes).toEqual(["* כרטיסים: נרשמו ב-9 מתוך 10 משחקים"]);
  });

  it("writes a line for each different count", () => {
    const six = [
      num("assists", 8, 100, 12.5),
      num("rebounds", 8, 200, 25),
      num("blocks", 7, 30, 4.3),
    ];
    const found = first(season([kind({ numbers: [SCORE, ...six] })]), "basketball");
    expect(found.notes).toEqual([
      "* אסיסטים, ריבאונדים: נרשמו ב-8 מתוך 10 משחקים",
      "* חסימות: נרשמו ב-7 מתוך 10 משחקים",
    ]);
  });

  it("keeps a dash for a number with too few games and says so", () => {
    const few = [num("clean_sheets", 10, 4), num("yellow", 3, null), num("red", 3, null)];
    const found = first(season([kind({ numbers: [SCORE, ...few] })]));
    expect(found.cells.map((cell) => cell.value)).toEqual(["4", null, null]);
    expect(found.notes).toEqual(["– אין מספיק נתונים: כרטיסים"]);
  });

  it("is left out when every cell is a dash, and the note has no dash", () => {
    const six = ["assists", "rebounds"] as const;
    const none = six.map((name) => num(name, 0, null));
    const found = first(season([kind({ numbers: [SCORE, ...none] })]), "basketball");
    expect(found.cells).toEqual([]);
    expect(found.notes).toEqual(["אין מספיק נתונים: אסיסטים, ריבאונדים"]);
  });

  it("says no points card when volleyball's points are too few, in a note without a dash", () => {
    const found = first(
      season([kind({ draws: null, numbers: [SCORE, num("points", 2, null)] })]),
      "volleyball",
    );
    expect(found.ratios.map((ratio) => ratio.key)).toEqual(["score"]);
    expect(found.notes).toEqual(["אין מספיק נתונים: נקודות"]);
  });
});

describe("the notes of what the season never or hardly recorded", () => {
  const stat = [num("clean_sheets", 10, 4)];

  it("say a stat was never recorded, and a stat recorded in a few games", () => {
    const data = season([kind({ numbers: [SCORE, ...stat] })], {
      unrecorded: ["yellow", "red"],
      sparse: [],
    });
    expect(first(data).notes).toEqual(["כרטיסים לא נרשמו העונה"]);
    const basketball = season([kind({ numbers: [SCORE, num("assists", 10, 90, 9)] })], {
      unrecorded: ["blocks"],
      sparse: ["steals", "rebounds"],
    });
    expect(first(basketball, "basketball").notes).toEqual([
      "חסימות לא נרשמו העונה",
      "חטיפות, ריבאונדים נרשמו בפחות ממחצית המשחקים",
    ]);
  });

  it("say nothing when the season leaves every stat out", () => {
    const data = season([kind({ numbers: [SCORE] })], {
      unrecorded: ["assists", "blocks"],
      sparse: ["rebounds"],
    });
    const found = first(data, "basketball");
    expect(found.notes).toEqual([]);
    expect(found.cells).toEqual([]);
  });

  it("come in the order: stars, dash, never, few games, unknown results", () => {
    const numbers = [SCORE, num("assists", 8, 80, 10), num("rebounds", 2, null)];
    const data = season([kind({ no_result: 1, wins: 5, draws: 2, losses: 2, numbers })], {
      unrecorded: ["blocks"],
      sparse: ["steals"],
    });
    expect(first(data, "basketball").notes).toEqual([
      "* אסיסטים: נרשמו ב-8 מתוך 10 משחקים",
      "– אין מספיק נתונים: ריבאונדים",
      "חסימות לא נרשמו העונה",
      "חטיפות נרשמו בפחות ממחצית המשחקים",
      "תוצאה לא ידועה: משחק אחד",
    ]);
  });

  it("do not appear when nothing applies", () => {
    const found = first(season([kind({ numbers: [SCORE, ...stat] })]));
    expect(found.notes).toEqual([]);
  });
});

describe("the tabs", () => {
  const all = kind({ numbers: [SCORE] });
  const league = kind({ kind: "league", games: 6, numbers: [SCORE] });
  const cup = kind({ kind: "cup", games: 4, numbers: [SCORE] });

  it("are one per kind, with the panel ids", () => {
    const found = model(season([all, league, cup]));
    expect(found.tabs).toBe(true);
    expect(found.kinds.map((item) => [item.label, item.panelId])).toEqual([
      ["כל הרשמיים", "numbers-all"],
      ["ליגה", "numbers-league"],
      ["גביע", "numbers-cup"],
    ]);
  });

  it("are none when the one kind has every game", () => {
    const found = model(season([all, { ...league, games: 10 }]));
    expect(found.tabs).toBe(false);
    expect(found.kinds).toHaveLength(1);
  });

  it("are none for a season with no official game", () => {
    expect(numbersModel(null, "football", "numbers")).toBeNull();
  });
});

describe("a season of under 3 official games", () => {
  const SCORE = num("score", 2, 4, 2, 1, 0.5);
  const at = (games: number) =>
    numbersModel(season([kind({ games, numbers: [SCORE] })]), "football", "numbers");
  it("has no numbers, so no section and no entry in the contents", () => {
    expect(at(1)).toBeNull();
    expect(at(2)).toBeNull();
    expect(at(3)).not.toBeNull();
  });
});
