import { describe, expect, it } from "vitest";
import {
  busy,
  cardsGame,
  derby,
  extraTime,
  mkBoxscore,
  NAMES,
  type PlayerSpec,
  unknownMinutes,
} from "./boxscore.fixtures";
import { buildTimeline, type TimelineModel } from "./timeline";
import { LABEL_GAP, MARK_CLEAR, markWidth, REF_WIDTH, STEM_W } from "./timeline-layout";

const CLEAR = 3;

/** The invariants of a laid-out timeline, checked on the model's own rectangles: every label box
 * apart from every other by the gap (any side, any row), every stem clear of every other label,
 * every stem attached to its own label, everything inside the strip. Returns the broken ones. */
function problems(model: TimelineModel): string[] {
  const bad: string[] = [];
  const L = model.labels;
  for (const [i, a] of L.entries()) {
    const inside =
      a.box.left >= -STEM_W / 2 && a.box.right <= REF_WIDTH + model.overflow + STEM_W / 2;
    if (!inside) bad.push(`${a.key}: outside the strip`);
    const attached = a.stem.x >= a.box.left && a.stem.x <= a.box.right;
    const touches = a.stem.top === a.box.bottom || a.stem.bottom === a.box.top;
    if (!attached || !touches) bad.push(`${a.key}: stem not on its label`);
    if (a.box.top < 0 || a.box.bottom > model.height) bad.push(`${a.key}: outside the height`);
    for (const b of L.slice(i + 1)) {
      const verticalOverlap = a.box.top < b.box.bottom && b.box.top < a.box.bottom;
      if (
        verticalOverlap &&
        a.box.left < b.box.right + LABEL_GAP &&
        b.box.left < a.box.right + LABEL_GAP
      ) {
        bad.push(`${a.key} and ${b.key}: labels overlap`);
      }
    }
    for (const b of L) {
      if (a === b) continue;
      const crosses =
        a.stem.x + STEM_W / 2 + CLEAR > b.box.left &&
        a.stem.x - STEM_W / 2 - CLEAR < b.box.right &&
        a.stem.top < b.box.bottom &&
        a.stem.bottom > b.box.top;
      if (crosses) bad.push(`stem of ${a.key} crosses ${b.key}`);
    }
  }
  // Marks (cards, substitutions). Always: inside the bar (or the `*` zone), in order among
  // themselves and against the goal stems of their side, on their half's side of the dashed
  // lines (an order wins over spacing). Where the stretch between two walls has room (`!tight`):
  // no mark covers another or a stem.
  const px = (percent: number) => (percent / 100) * REF_WIDTH;
  const barEndPx = px(model.barEnd);
  const TOL = 0.5;
  for (const [i, a] of model.marks.entries()) {
    const ax = px(a.at);
    const half = markWidth(a.icons) / 2;
    const [lo, hi] = a.zone ? [barEndPx, REF_WIDTH] : [0, barEndPx];
    if (ax < lo - TOL || ax > hi + TOL) bad.push(`mark ${a.key}: centre outside its bar or zone`);
    if (!a.tight && (ax - half < lo - TOL || ax + half > hi + TOL))
      bad.push(`mark ${a.key}: outside its bar or zone`);
    for (const l of L) {
      if (l.side !== a.side || l.zone !== a.zone) continue;
      if (a.order < l.order && ax > l.stemX + TOL)
        bad.push(`mark ${a.key} is after the stem of ${l.key}`);
      if (a.order > l.order && ax < l.stemX - TOL)
        bad.push(`mark ${a.key} is before the stem of ${l.key}`);
      if (!a.tight && Math.abs(l.stemX - ax) < half + STEM_W / 2)
        bad.push(`mark ${a.key} sits on the stem of ${l.key}`);
    }
    if (!a.zone) {
      const lines: [number, number][] = [[px(model.halftimeAt), 45]];
      if (model.extraTimeAt !== null) lines.push([px(model.extraTimeAt), 90]);
      for (const [lineX, minute] of lines) {
        if (a.order <= minute && ax > lineX + TOL)
          bad.push(`mark ${a.key} is after the ${minute}′ line`);
        if (a.order > minute && ax < lineX - TOL)
          bad.push(`mark ${a.key} is before the ${minute}′ line`);
      }
    }
    if (a.tight && stretchNeed(model, a) <= stretchRoom(model, a) + TOL)
      bad.push(`mark ${a.key}: its stretch was tightened but has room`);
    for (const c of model.marks.slice(i + 1)) {
      if (a.side !== c.side || a.zone !== c.zone) continue;
      const cx = px(c.at);
      if (a.order < c.order && ax > cx + TOL)
        bad.push(`marks ${a.key} and ${c.key} are out of order`);
      if (a.order > c.order && ax < cx - TOL)
        bad.push(`marks ${a.key} and ${c.key} are out of order`);
      const gap = Math.abs(ax - cx) - (half + markWidth(c.icons) / 2);
      if (!a.tight && !c.tight && gap < MARK_CLEAR - TOL)
        bad.push(`marks ${a.key} and ${c.key} overlap`);
    }
  }
  return bad;
}

/** The walls around a mark's stretch, from the model: stems of its side and zone, the dashed
 * lines, the ends. Returns the stretch's two edges (the room for marks is between them). */
function stretchEdges(model: TimelineModel, mark: TimelineModel["marks"][number]) {
  const px = (percent: number) => (percent / 100) * REF_WIDTH;
  const barEnd = px(model.barEnd);
  const walls = model.labels
    .filter((l) => l.side === mark.side && l.zone === mark.zone)
    .map((l) => ({ x: l.stemX, half: STEM_W / 2 + MARK_CLEAR }));
  if (!mark.zone) {
    walls.push({ x: px(model.halftimeAt), half: MARK_CLEAR });
    if (model.extraTimeAt !== null) walls.push({ x: px(model.extraTimeAt), half: MARK_CLEAR });
  }
  const ax = px(mark.at);
  const left = walls.filter((w) => w.x <= ax).sort((p, q) => q.x - p.x)[0];
  const right = walls.filter((w) => w.x > ax).sort((p, q) => p.x - q.x)[0];
  const from = left ? left.x + left.half : mark.zone ? barEnd : 0;
  const to = right ? right.x - right.half : mark.zone ? REF_WIDTH : barEnd;
  return {
    from,
    to,
    lo: left?.x ?? (mark.zone ? barEnd : 0),
    hi: right?.x ?? (mark.zone ? REF_WIDTH : barEnd),
  };
}

function stretchRoom(model: TimelineModel, mark: TimelineModel["marks"][number]): number {
  const { from, to } = stretchEdges(model, mark);
  return to - from;
}

/** The width the marks of this mark's stretch need together, with the spacing. */
function stretchNeed(model: TimelineModel, mark: TimelineModel["marks"][number]): number {
  const { lo, hi } = stretchEdges(model, mark);
  const inside = model.marks.filter((m) => {
    const x = (m.at / 100) * REF_WIDTH;
    return m.side === mark.side && m.zone === mark.zone && x >= lo && x <= hi;
  });
  return inside.reduce((sum, m) => sum + markWidth(m.icons), 0) + MARK_CLEAR * (inside.length - 1);
}

function build(box: ReturnType<typeof derby>): TimelineModel {
  const model = buildTimeline(box, NAMES);
  if (!model) throw new Error("no timeline");
  return model;
}

describe("derby 3:2", () => {
  const model = build(derby());

  it("puts the goals at the designs' positions and sides", () => {
    const goals = model.labels.map((l) => [l.minuteText, l.side, l.at, l.chip, l.name]);
    expect(goals).toEqual([
      ["3′", "maccabi", 3.16, "1:0", "פריצה"],
      ["50′", "maccabi", 52.63, "2:1", "קניקובסקי"],
      ["93′", "maccabi", 97.89, "3:2", "יובאנוביץ׳"],
      ["26′", "opponent", 27.37, "1:1", "בן ביטון"],
      ["67′", "opponent", 70.53, "2:2", "דוידה"],
    ]);
  });

  it("hangs a late label toward earlier minutes and an early one toward later", () => {
    expect(model.labels.find((l) => l.minuteText === "93′")?.hang).toBe("earlier");
    expect(model.labels.find((l) => l.minuteText === "3′")?.hang).toBe("later");
  });

  it("colours the bar by the lead", () => {
    expect(model.lead).toBe(true);
    expect(model.segments).toEqual([
      { at: 3.16, length: 24.21, tone: "lead" },
      { at: 52.63, length: 17.89, tone: "lead" },
      { at: 97.89, length: 2.11, tone: "lead" },
    ]);
    expect(model.halftimeAt).toBe(47.37);
    expect(model.extraTimeAt).toBeNull();
    expect(model.span).toBe(95);
  });

  it("takes one row each side, two lines high where an assist is known", () => {
    // 12 of padding, then 44 (scorer and assist) + 10 of gap + 34 for the marks.
    expect(model.barTop).toBe(100);
    // The bar (12), the opponent's row 30 + 10 + 34, the gap and the axis (8 + 26).
    expect(model.height).toBe(100 + 12 + 74 + 34);
    expect(model.labels.every((l) => l.row === 0)).toBe(true);
  });

  it("groups cards and substitutions by side and minute", () => {
    const at56 = model.marks.find((m) => m.side === "maccabi" && m.at === 58.95);
    expect(at56?.icons).toEqual(["sub-swap"]);
    expect(at56?.card).toEqual({
      minuteText: "56′",
      score: null,
      rows: [
        { icon: "sub-in", text: "ג׳ורג׳ה יובאנוביץ׳", note: "נכנס" },
        { icon: "sub-out", text: "אילון אלמוג", note: "יצא" },
      ],
    });
    expect(model.marks.find((m) => m.card.minuteText === "49′")?.icons).toEqual(["yellow-card"]);
  });

  it("says every event in words for screen readers", () => {
    expect(model.labels[0]?.spoken).toBe(
      "פריצה 3′ 1:0 דן ביטון, דקה 3, שער למכבי תל אביב: סטיפה פריצה, בישול: דן ביטון",
    );
    expect(model.marks.find((m) => m.card.minuteText === "56′")?.spoken).toBe(
      "דקה 56, מכבי תל אביב: ג׳ורג׳ה יובאנוביץ׳ נכנס, אילון אלמוג יצא",
    );
  });

  it("is clean", () => {
    expect(problems(model)).toEqual([]);
  });
});

describe("assists", () => {
  const players = [{ name: "א כהן" }, { name: "ב לוי" }, { name: "ג דנון" }];
  const assistsOf = (events: Parameters<typeof mkBoxscore>[0]["events"]) =>
    build(mkBoxscore({ maccabi: players, opponent: [{ name: "ד אורן" }], events })).labels.map(
      (l) => l.assist,
    );
  const goal = { side: "maccabi", who: "א כהן", event: "goal", minute: 20 } as const;
  const assist = { side: "maccabi", who: "ב לוי", event: "assist", minute: 20 } as const;

  it("shows the only assist of the goal's team and minute, on the chip, its card and in the legend", () => {
    const model = build(mkBoxscore({ maccabi: players, opponent: [], events: [goal, assist] }));
    expect(model.labels[0]?.assist).toBe("לוי");
    expect(model.labels[0]?.card.rows).toEqual([
      { icon: "goal", text: "א כהן", note: "" },
      { icon: "assist", text: "ב לוי", note: "בישול" },
    ]);
    expect(model.legend.assist).toBe(true);
  });

  it("does not guess: two goals or two assists in one minute, another minute, an own goal", () => {
    expect(assistsOf([goal, { ...goal, who: "ג דנון" }, assist])).toEqual([null, null]);
    expect(assistsOf([goal, assist, { ...assist, who: "ג דנון" }])).toEqual([null]);
    expect(assistsOf([goal, { ...assist, minute: 21 }])).toEqual([null]);
    expect(assistsOf([{ ...goal, how: "own_goal" }, assist])).toEqual([null]);
  });
});

describe("rows", () => {
  const rowsAt = (minutes: number[]) =>
    new Map(build(busy("maccabi", minutes)).labels.map((l) => [l.minuteText, l.row]));

  it("puts a goal that comes close after another on top of it, and a lone one next to the bar", () => {
    const rows = rowsAt([40, 41, 80]);
    expect(rows.get("41′")).toBe(0);
    expect(rows.get("40′")).toBe(1);
    expect(rows.get("80′")).toBe(1);
  });

  it("keeps two goals in one row when one can hang back and the other forward", () => {
    expect([...rowsAt([40, 45]).values()]).toEqual([0, 0]);
  });

  it("goes under an earlier goal only near kick-off, where that one has no room to hang back", () => {
    const rows = rowsAt([2, 6]);
    expect(rows.get("2′")).toBe(0);
    expect(rows.get("6′")).toBe(1);
  });
});

describe("no overlap and no crossing", () => {
  const fixtures: [string, ReturnType<typeof derby>][] = [
    ["derby", derby()],
    ["7 goals for Maccabi", busy("maccabi", [5, 12, 13, 30, 31, 44, 90])],
    ["11 goals for the opponent, same minutes", busy("opponent")],
    ["goals in one minute", busy("maccabi", [45, 45, 45, 45])],
    ["goals at the very end", busy("opponent", [88, 89, 90, 91, 92, 93, 94, 95])],
    ["goals at the very start", busy("maccabi", [1, 1, 2, 2, 3])],
    ["extra time", extraTime()],
    ["unknown minutes", unknownMinutes()],
    ["cards", cardsGame()],
    [
      "a swap and a yellow around goals at 55, 58 and 61",
      mkBoxscore({
        maccabi: [
          { name: "א א" },
          { name: "ב ב" },
          { name: "ג ג" },
          { name: "ד ד" },
          { name: "ה ה" },
        ],
        opponent: [],
        events: [
          { side: "maccabi", who: "א א", event: "goal", minute: 55 },
          { side: "maccabi", who: "ב ב", event: "goal", minute: 58 },
          { side: "maccabi", who: "ג ג", event: "goal", minute: 61 },
          { side: "maccabi", who: "ד ד", event: "sub_out", minute: 55 },
          { side: "maccabi", who: "ה ה", event: "sub_in", minute: 55 },
          { side: "maccabi", who: "ד ד", event: "yellow", minute: 56 },
        ],
      }),
    ],
    [
      "cards and swaps at neighbouring minutes",
      mkBoxscore({
        maccabi: [{ name: "א א" }, { name: "ב ב" }, { name: "ג ג" }, { name: "ד ד" }],
        opponent: [{ name: "ה ה" }],
        events: [
          { side: "maccabi", who: "א א", event: "goal", minute: 10 },
          ...[43, 44, 45, 46, 47].flatMap((minute, i) => [
            { side: "maccabi" as const, who: "ב ב", event: "sub_out" as const, minute },
            { side: "maccabi" as const, who: "ג ג", event: "sub_in" as const, minute },
            {
              side: "maccabi" as const,
              who: "ד ד",
              event: i % 2 ? ("red" as const) : ("yellow" as const),
              minute,
            },
          ]),
        ],
      }),
    ],
  ];

  it.each(fixtures)("%s", (_name, box) => {
    expect(problems(build(box))).toEqual([]);
  });

  it("holds for 100 random games", () => {
    let seed = 20261221;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const players = (p: string): PlayerSpec[] =>
      Array.from({ length: 16 }, (_, i) => ({
        name: `${p}${i} ${"אבגדהוזחטיכלמנסעפצקרשת"[i]?.repeat(1 + (i % 7))}`,
        number: i,
      }));
    const mac = players("מ");
    const opp = players("י");
    for (let g = 0; g < 100; g++) {
      const n = Math.floor(rnd() * 15);
      const cluster = rnd() < 0.5 ? Math.floor(rnd() * 90) : null;
      const events = Array.from({ length: n }, () => {
        const side = rnd() < 0.5 ? ("maccabi" as const) : ("opponent" as const);
        const roll = rnd();
        const minute =
          roll < 0.1
            ? null
            : cluster !== null && roll < 0.6
              ? cluster + Math.floor(rnd() * 3)
              : 1 + Math.floor(rnd() * (rnd() < 0.1 ? 120 : 94));
        const pool = side === "maccabi" ? mac : opp;
        return {
          side,
          who: (pool[Math.floor(rnd() * 16)] as PlayerSpec).name,
          event: (
            [
              "goal",
              "goal",
              "goal",
              "goal",
              "yellow",
              "red",
              "second_yellow",
              "sub_in",
              "sub_out",
            ] as const
          )[Math.floor(rnd() * 9)] as "goal",
          minute,
          how: rnd() < 0.1 ? ("own_goal" as const) : rnd() < 0.1 ? ("penalty" as const) : null,
        };
      });
      const model = buildTimeline(mkBoxscore({ maccabi: mac, opponent: opp, events }), NAMES);
      if (model) expect(problems(model), `game ${g}`).toEqual([]);
    }
  });
});

describe("a busy game", () => {
  it("stacks labels into rows, never past the bar's end", () => {
    const model = build(busy("opponent"));
    expect(Math.max(...model.labels.map((l) => l.row))).toBeGreaterThan(1);
    expect(model.labels.every((l) => l.side === "opponent")).toBe(true);
    expect(model.overflow).toBeGreaterThanOrEqual(0);
  });

  it("nudges stems at least 6px apart on one side", () => {
    const model = build(busy("maccabi", [45, 45, 45, 45]));
    const xs = model.labels.map((l) => l.stemX).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++)
      expect((xs[i] as number) - (xs[i - 1] as number)).toBeGreaterThanOrEqual(6);
  });
});

describe("extra time", () => {
  const model = build(extraTime());

  it("runs the bar to 120 with the dashed line at 90", () => {
    expect(model.span).toBe(120);
    expect(model.extraTime).toBe(true);
    expect(model.extraTimeAt).toBe(75);
    expect(model.ticks.find((t) => t.kind === "extra")?.text).toBe("הארכה");
    expect(model.ticks.some((t) => t.text === "120′")).toBe(true);
    expect(model.ticks.some((t) => t.text === "105′" && t.kind === "phone")).toBe(true);
  });

  it("lets a goal at 119 clear one at 91 by taking the outer row, with no overflow", () => {
    expect(model.overflow).toBe(0);
    const late = model.labels.find((l) => l.minuteText === "119′");
    const early = model.labels.find((l) => l.minuteText === "91′");
    expect(late?.row).toBeLessThan(early?.row ?? 0);
  });

  it("puts a goal of the 119th minute inside the bar", () => {
    const last = model.labels.find((l) => l.minuteText === "119′");
    expect(last?.at).toBeCloseTo(99.17, 1);
    expect(last?.suffix).toBe("(פנדל)");
  });
});

describe("a minute of 96 to 100 widens the bar to 100", () => {
  it("does", () => {
    const box = busy("maccabi", [30, 98]);
    expect(build(box).span).toBe(100);
  });
});

describe("unknown minutes", () => {
  const model = build(unknownMinutes());

  it("ends the bar before the * zone: gray there would read as a draw", () => {
    expect(model.barEnd).toBeGreaterThan(0);
    expect(model.barEnd).toBeLessThanOrEqual(88);
    expect(build(derby()).barEnd).toBe(100);
  });

  it("shows * labels in an end zone, with no lead colours or chips", () => {
    expect(model.hasUnknownMinute).toBe(true);
    expect(model.lead).toBe(false);
    expect(model.segments).toEqual([]);
    expect(model.labels.every((l) => l.chip === null)).toBe(true);
    const stars = model.labels.filter((l) => l.minuteText === "*");
    expect(stars).toHaveLength(3);
    for (const s of stars) expect(s.stemX).toBeGreaterThan(REF_WIDTH * 0.88);
    expect(model.ticks.some((t) => t.kind === "unknown" && t.text === "*")).toBe(true);
  });

  it("keeps the wiki's order within the zone", () => {
    const stars = model.labels.filter((l) => l.minuteText === "*");
    const xs = (side: string) => stars.filter((l) => l.side === side).map((l) => l.key);
    expect(xs("maccabi")).toEqual(["goal-2", "goal-3"]);
  });

  it("marks a card with an unknown minute in the zone", () => {
    const card = model.marks.find((m) => m.card.minuteText === "*");
    expect(card?.at).toBeGreaterThan(88);
    expect(card?.icons).toEqual(["yellow-card"]);
  });

  it("says that a goal's minute is not known", () => {
    expect(model.labels.find((l) => l.minuteText === "*")?.spoken).toContain("דקה לא ידועה");
  });
});

describe("cards", () => {
  const model = build(cardsGame());

  it("draws a second yellow as its own icon and shows the red legend", () => {
    expect(model.marks.find((m) => m.card.minuteText === "70′")?.icons).toEqual(["second-yellow"]);
    expect(model.marks.find((m) => m.card.minuteText === "80′")?.icons).toEqual(["red-card"]);
    expect(model.legend.red).toBe(true);
    expect(build(derby()).legend.red).toBe(false);
  });
});

describe("no timeline", () => {
  it("when no goal or card has a minute", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב" }],
      opponent: [{ name: "ג ד" }],
      events: [
        { side: "maccabi", who: "א ב", event: "goal", minute: null },
        { side: "maccabi", who: "א ב", event: "sub_out", minute: 60 },
      ],
    });
    expect(buildTimeline(box, NAMES)).toBeNull();
  });

  it("for a game with no events", () => {
    const box = mkBoxscore({ maccabi: [], opponent: [], events: [] });
    expect(buildTimeline(box, NAMES)).toBeNull();
  });
});

describe("own goals", () => {
  it("count for the other side's lane", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב" }],
      opponent: [{ name: "ג ד" }],
      events: [{ side: "opponent", who: "ג ד", event: "goal", minute: 12, how: "own_goal" }],
    });
    const label = (buildTimeline(box, NAMES) as TimelineModel).labels[0];
    expect(label?.side).toBe("maccabi");
    expect(label?.suffix).toBe("(עצמי)");
    expect(label?.chip).toBe("1:0");
  });
});

describe("goal labels, legend and span", () => {
  const twoSides = (events: Parameters<typeof mkBoxscore>[0]["events"], extra?: boolean) =>
    mkBoxscore({
      maccabi: [{ name: "ישראל ישראלי" }, { name: "לא-ידוע-מכבי", placeholder: true }],
      opponent: [{ name: "דן כהן" }],
      events,
      extraTime: extra ?? null,
    });

  it("labels a goal of an unknown player with לא ידוע, not the wiki's stand-in name", () => {
    const model = build(
      twoSides([{ side: "maccabi", who: "לא-ידוע-מכבי", event: "goal", minute: 20 }]),
    );
    expect(model.labels.map((l) => l.name)).toEqual(["לא ידוע"]);
    expect(model.labels[0]?.spoken).toContain("לא ידוע");
    expect(model.labels[0]?.spoken).not.toContain("לא-ידוע-מכבי");
  });

  it("turns the red-card legend on for a red or a second yellow, not for a yellow", () => {
    const withCard = (event: "yellow" | "second_yellow" | "red") =>
      build(
        twoSides([
          { side: "maccabi", who: "ישראל ישראלי", event: "goal", minute: 20 },
          { side: "opponent", who: "דן כהן", event, minute: 50 },
        ]),
      ).legend.red;
    expect(withCard("yellow")).toBe(false);
    expect(withCard("second_yellow")).toBe(true);
    expect(withCard("red")).toBe(true);
  });

  it("keeps the 95-minute span at 95 and widens it to 100 at 96", () => {
    const at = (minute: number) =>
      build(twoSides([{ side: "maccabi", who: "ישראל ישראלי", event: "goal", minute }]));
    expect(at(95).span).toBe(95);
    expect(at(96).span).toBe(100);
  });

  it("is extra time only when the API says so, never from a late minute", () => {
    const goal = [
      { side: "maccabi" as const, who: "ישראל ישראלי", event: "goal" as const, minute: 105 },
    ];
    expect(build(twoSides(goal, false)).extraTime).toBe(false);
    expect(build(twoSides(goal, true)).extraTime).toBe(true);
    expect(build(twoSides(goal, true)).span).toBe(120);
  });
});

describe("marks that share a minute with a goal", () => {
  it("puts the swap before the goal's stem when the yellow takes the room after it", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "א א" },
        { name: "ב ב" },
        { name: "ג ג" },
        { name: "ד ד" },
        { name: "ה ה" },
      ],
      opponent: [],
      events: [
        { side: "maccabi", who: "א א", event: "goal", minute: 55 },
        { side: "maccabi", who: "ב ב", event: "goal", minute: 58 },
        { side: "maccabi", who: "ג ג", event: "goal", minute: 61 },
        { side: "maccabi", who: "ד ד", event: "sub_out", minute: 55 },
        { side: "maccabi", who: "ה ה", event: "sub_in", minute: 55 },
        { side: "maccabi", who: "ד ד", event: "yellow", minute: 56 },
      ],
    });
    const model = build(box);
    const swap = model.marks.find((m) => m.icons.includes("sub-swap"));
    const yellow = model.marks.find((m) => m.icons.includes("yellow-card"));
    const stem55 = model.labels.find((l) => l.order === 55)?.stemX ?? 0;
    expect(model.marks.every((m) => !m.tight)).toBe(true);
    expect(((swap?.at ?? 0) / 100) * REF_WIDTH).toBeLessThan(stem55);
    expect(((yellow?.at ?? 0) / 100) * REF_WIDTH).toBeGreaterThan(stem55);
    expect(problems(model)).toEqual([]);
  });
});
