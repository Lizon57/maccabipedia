import { describe, expect, it } from "vitest";
import { cardsGame, derby, mkBoxscore, noNumbers, unknownMinutes } from "./boxscore.fixtures";
import { buildLineups, type LineupSide } from "./lineups";

/** The bench line as one text, or null with nobody on the bench. */
const benchLine = (side: LineupSide | undefined) =>
  side?.benchItems.length
    ? side.benchItems.map((i) => `${i.name}${i.after ? ` ${i.after}` : ""}`).join(", ")
    : null;

describe("derby lineups", () => {
  const [mac, opp] = buildLineups(derby());

  it("lists starters by number, then the substitutes who came on by minute, tinted", () => {
    expect(mac?.rows.map((r) => [r.name, r.substitute])).toEqual([
      ["דניאל פרץ", false],
      ["עידן נחמיאס", false],
      ["דן גלזר", false],
      ["סטיפה פריצה", false],
      ["דן ביטון", false],
      ["גבי קניקובסקי", false],
      ["אילון אלמוג", false],
      ["ג׳ורג׳ה יובאנוביץ׳", true],
      ["טל בן חיים (החלוץ)", true],
    ]);
  });

  it("puts the players who did not play on the bench line, goalkeeper marked", () => {
    expect(benchLine(mac)).toBe("ייני, טננבאום (שוער), בלטקסה");
  });

  it("marks goalkeeper and captain, and keeps each player's events by minute", () => {
    expect(mac?.rows[0]?.goalkeeper).toBe(true);
    expect(mac?.rows.find((r) => r.name === "דן גלזר")?.captain).toBe(true);
    const frizza = mac?.rows.find((r) => r.name === "סטיפה פריצה");
    expect(frizza?.events.map((e) => [e.kind, e.minuteText])).toEqual([
      ["goal", "3′"],
      ["sub-out", "87′"],
    ]);
    const sub = mac?.rows.find((r) => r.name.startsWith("ג׳ורג׳ה"));
    expect(sub?.events.map((e) => [e.kind, e.minuteText])).toEqual([
      ["sub-in", "56′"],
      ["goal", "93′"],
    ]);
  });

  it("gives each team its own coach, null when unknown", () => {
    expect(mac?.coach).toBe("ז׳ורז׳ פאר");
    expect(opp?.coach).toBeNull();
  });

  it("shows the number column", () => {
    expect(mac?.showNumbers).toBe(true);
  });
});

describe("a team with no numbers", () => {
  it("has no number column", () => {
    const [mac, opp] = buildLineups(noNumbers());
    expect(mac?.showNumbers).toBe(false);
    expect(opp?.showNumbers).toBe(false);
  });

  it("keeps the column when some number is known", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "א ב", number: 7, starter: true },
        { name: "ג ד", starter: true },
      ],
      opponent: [{ name: "ה ו" }],
      events: [],
    });
    const [mac, opp] = buildLineups(box);
    expect(mac?.showNumbers).toBe(true);
    expect(opp?.showNumbers).toBe(false);
    expect(mac?.rows[1]?.number).toBeNull();
  });
});

describe("events", () => {
  it("shows * for an unknown minute and flags the footnote", () => {
    const [mac] = buildLineups(unknownMinutes());
    expect(mac?.hasUnknownMinute).toBe(true);
    const row = mac?.rows.find((r) => r.events.some((e) => e.minute === null));
    expect(row?.events.find((e) => e.minute === null)?.minuteText).toBe("*");
  });

  it("lists a yellow, then the second yellow", () => {
    const [mac, opp] = buildLineups(cardsGame());
    expect(mac?.rows.find((r) => r.name.startsWith("מ5 "))?.events.map((e) => e.kind)).toEqual([
      "yellow-card",
      "second-yellow",
    ]);
    expect(opp?.rows.find((r) => r.name.startsWith("י2 "))?.events.map((e) => e.kind)).toEqual([
      "red-card",
    ]);
  });

  it("marks a penalty and an own goal", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב", starter: true }],
      opponent: [{ name: "ג ד", starter: true }],
      events: [
        { side: "maccabi", who: "א ב", event: "goal", minute: 10, how: "penalty" },
        { side: "opponent", who: "ג ד", event: "goal", minute: 20, how: "own_goal" },
      ],
    });
    const [mac, opp] = buildLineups(box);
    expect(mac?.rows[0]?.events[0]?.suffix).toBe("(פנדל)");
    expect(opp?.rows[0]?.events[0]?.suffix).toBe("(עצמי)");
  });
});

describe("missing data", () => {
  it("draws no table for a team without players", () => {
    const box = mkBoxscore({ maccabi: [{ name: "א ב", starter: true }], opponent: [], events: [] });
    expect(buildLineups(box).map((s) => s.side)).toEqual(["maccabi"]);
  });

  it("shows a player with starter null untinted with his events, in the wiki's order", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "א ב", starter: true },
        { name: "ג ד" },
        { name: "ה ו" },
        { name: "ז ח", starter: false },
        { name: "ט י", starter: false },
      ],
      opponent: [],
      events: [
        { side: "maccabi", who: "ג ד", event: "yellow", minute: 12 },
        { side: "maccabi", who: "ה ו", event: "sub_in", minute: 60 },
        { side: "maccabi", who: "ט י", event: "sub_in", minute: 70 },
      ],
    });
    const [mac] = buildLineups(box);
    expect(mac?.rows.map((r) => [r.name, r.substitute])).toEqual([
      ["א ב", false],
      ["ג ד", false],
      ["ה ו", true],
      ["ט י", true],
    ]);
    expect(mac?.rows[1]?.events.map((e) => e.kind)).toEqual(["yellow-card"]);
    expect(benchLine(mac)).toBe("ח");
  });

  it("keeps a bench player (starter false) with no sub_in on the bench even with another event", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב", starter: false }],
      opponent: [],
      events: [{ side: "maccabi", who: "א ב", event: "yellow", minute: 80 }],
    });
    const [mac] = buildLineups(box);
    expect(mac?.rows).toEqual([]);
    expect(benchLine(mac)).toBe("ב (כרטיס צהוב 80′)");
  });

  it("shows a placeholder player as unknown", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "לא-ידוע-האקן", starter: true, placeholder: true },
        { name: "ה ו", starter: false, placeholder: false },
      ],
      opponent: [],
      events: [],
    });
    const [mac] = buildLineups(box);
    expect(mac?.rows[0]?.placeholder).toBe(true);
    expect(mac?.rows[0]?.name).toBe("");
  });
});

describe("row order", () => {
  it("puts the goalkeeper first, then numbers, then players with no number, then the unflagged, then substitutes", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "ט ט", number: 9, starter: true },
        { name: "ח ח", starter: true },
        { name: "ג ג", number: 3, starter: true },
        { name: "ש ש", number: 22, starter: true, goalkeeper: true },
        { name: "נ נ", starter: null },
        { name: "ס ס", number: 14, starter: false },
        { name: "ע ע", number: 7, starter: false },
        { name: "פ פ", number: 8, starter: false },
      ],
      opponent: [],
      events: [
        { side: "maccabi", who: "נ נ", event: "yellow", minute: 5 },
        { side: "maccabi", who: "ס ס", event: "sub_in", minute: null },
        { side: "maccabi", who: "ע ע", event: "sub_in", minute: 80 },
        { side: "maccabi", who: "פ פ", event: "sub_in", minute: 60 },
      ],
    });
    const [mac] = buildLineups(box);
    expect(mac?.rows.map((r) => r.name)).toEqual([
      "ש ש",
      "ג ג",
      "ט ט",
      "ח ח",
      "נ נ",
      "פ פ",
      "ע ע",
      "ס ס",
    ]);
  });

  it("shows a name with the missing space before its disambiguator", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "אלי כהן(החיפאי)", starter: true }],
      opponent: [],
      events: [],
    });
    expect(buildLineups(box)[0]?.rows[0]?.name).toBe("אלי כהן (החיפאי)");
  });
});

describe("bench names, coach and bench cards", () => {
  it("uses the full name on the bench when any player of the game shares the surname", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "יונתן כהן", starter: true },
        { name: "דן כהן", starter: false },
        { name: "עמית לוי", starter: false },
      ],
      opponent: [{ name: "רן אברהם", starter: false }],
      events: [],
    });
    const [mac] = buildLineups(box);
    expect(benchLine(mac)).toBe("דן כהן, לוי");
  });

  it("also counts a player of the other team", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "דן כהן", starter: false }],
      opponent: [{ name: "יוסי כהן", starter: true }],
      events: [],
    });
    expect(benchLine(buildLineups(box)[0])).toBe("דן כהן");
  });

  it("shows a placeholder coach as no coach", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב", starter: true }],
      opponent: [{ name: "ג ד", starter: true }],
      events: [],
      coaches: { maccabi: "מאמן מכבי", opponent: "מאמן יריב" },
    });
    const [mac, opp] = buildLineups(box);
    expect(mac?.coach).toBe("מאמן מכבי");
    const side = box.sides[1];
    if (side?.coach) side.coach.placeholder = true;
    expect(buildLineups(box)[1]?.coach).toBeNull();
    expect(opp?.coach).toBe("מאמן יריב");
  });

  it("writes a bench player's card and minute after his name, with the goalkeeper note", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "א אלף", starter: false, goalkeeper: true },
        { name: "ב בית", starter: false },
        { name: "ג גימל", starter: false },
      ],
      opponent: [],
      events: [
        { side: "maccabi", who: "ב בית", event: "red", minute: 91 },
        { side: "maccabi", who: "ג גימל", event: "yellow", minute: null },
      ],
    });
    expect(benchLine(buildLineups(box)[0])).toBe(
      "אלף (שוער), בית (כרטיס אדום 91′), גימל (כרטיס צהוב *)",
    );
  });

  it("writes a bench player's goal and assist, with the penalty note, after his name", () => {
    const box = mkBoxscore({
      maccabi: [
        { name: "א אלף", starter: false },
        { name: "ב בית", starter: false },
      ],
      opponent: [],
      events: [
        { side: "maccabi", who: "א אלף", event: "goal", minute: 7, how: "penalty" },
        { side: "maccabi", who: "ב בית", event: "assist", minute: 30 },
      ],
    });
    expect(benchLine(buildLineups(box)[0])).toBe("אלף (שער 7′ (פנדל)), בית (בישול 30′)");
  });

  it("gives every event of a player its own key, also two goals at the same unknown minute", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "א ב", starter: true }],
      opponent: [],
      events: [
        { side: "maccabi", who: "א ב", event: "goal", minute: null },
        { side: "maccabi", who: "א ב", event: "goal", minute: null },
      ],
    });
    const keys = buildLineups(box)[0]?.rows[0]?.events.map((e) => e.key) ?? [];
    expect(new Set(keys).size).toBe(2);
  });
});
