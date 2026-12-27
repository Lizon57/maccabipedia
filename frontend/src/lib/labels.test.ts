import { describe, expect, it } from "vitest";
import {
  cleanSheetsShort,
  cleanSheetsText,
  drawsText,
  GAME_TITLE_LABEL,
  gamesText,
  goalsText,
  HOME_AWAY_LABEL,
  homeAwayLabel,
  lossesText,
  MACCABI_NAME,
  officialGamesText,
  POSITION_LABEL,
  POSITIONS_BY_SPORT,
  playerGamesShort,
  playerGamesText,
  playersCountText,
  pointsText,
  resultText,
  SPORT_LABEL,
  TITLE_LABEL,
  TOP_SCORER_LABEL,
  titlesCountText,
  titlesWord,
  UNKNOWN,
  winsText,
} from "./labels";

const none = { awarded: null, penalties: null } as const;

describe("resultText", () => {
  it("says the plain results", () => {
    expect(resultText({ result: "win", ...none })).toBe("ניצחון");
    expect(resultText({ result: "draw", ...none })).toBe("תיקו");
    expect(resultText({ result: "loss", ...none })).toBe("הפסד");
  });
  it("adds the technical suffix for an awarded game", () => {
    expect(resultText({ result: "win", awarded: "win", penalties: null })).toBe("ניצחון טכני");
    expect(resultText({ result: "loss", awarded: "loss", penalties: null })).toBe("הפסד טכני");
  });
  it("adds the penalties suffix", () => {
    expect(resultText({ result: "win", awarded: null, penalties: "won" })).toBe("ניצחון בפנדלים");
    expect(resultText({ result: "loss", awarded: null, penalties: "lost" })).toBe("הפסד בפנדלים");
  });
  it("says the result is unknown when there is none", () => {
    expect(resultText({ result: null, ...none })).toBe("תוצאה לא ידועה");
  });
});

describe("labels", () => {
  it("covers every sport and home / away value", () => {
    expect(Object.keys(SPORT_LABEL)).toEqual(["football", "basketball", "volleyball"]);
    expect(HOME_AWAY_LABEL.neutral).toBe("נייטרלי");
    expect(HOME_AWAY_LABEL.radius).toBe("רדיוס");
    expect(homeAwayLabel("home")).toBe("בית");
    expect(homeAwayLabel(null)).toBeNull();
    expect(UNKNOWN).toBe("לא ידוע");
    expect(MACCABI_NAME).toBe("מכבי תל אביב");
  });
});

describe("season labels", () => {
  it("says the title words", () => {
    expect(TITLE_LABEL).toEqual({
      championship: "אליפות",
      promotion: "עליית ליגה",
      trophy: "זכייה",
    });
    expect(GAME_TITLE_LABEL).toEqual({
      championship: "זכייה באליפות",
      promotion: "עליית ליגה",
      trophy: "זכייה בתואר",
    });
    expect(titlesWord(1)).toBe("תואר");
    expect(titlesWord(2)).toBe("תארים");
    expect(titlesWord(3)).toBe("תארים");
  });
  it("counts official games", () => {
    expect(officialGamesText(35)).toBe("35 משחקים רשמיים");
    expect(officialGamesText(1)).toBe("משחק רשמי אחד");
    expect(officialGamesText(0)).toBe("אין משחקים רשמיים");
  });
  it("counts games", () => {
    expect(gamesText(30)).toBe("30 משחקים");
    expect(gamesText(1234)).toBe("1,234 משחקים");
    expect(gamesText(1)).toBe("משחק אחד");
    expect(gamesText(0)).toBe("0 משחקים");
  });
});

describe("squad words", () => {
  it("counts a player's games", () => {
    expect(playerGamesText(46)).toBe("46 משחקים");
    expect(playerGamesText(1)).toBe("משחק אחד");
    expect(playerGamesText(0)).toBe("לא שיחק");
    expect(playerGamesShort(46)).toBe("46 מש׳");
    expect(playerGamesShort(1)).toBe("משחק אחד");
    expect(playerGamesShort(0)).toBe("לא שיחק");
  });
  it("counts goals, points and clean sheets with one in words", () => {
    expect(goalsText(17)).toBe("17 שערים");
    expect(goalsText(1)).toBe("שער אחד");
    expect(pointsText(1022)).toBe("1,022 נקודות");
    expect(pointsText(1)).toBe("נקודה אחת");
    expect(cleanSheetsText(16)).toBe("16 רשתות נקיות");
    expect(cleanSheetsText(1)).toBe("רשת נקייה אחת");
    expect(cleanSheetsShort(16)).toBe("16 ללא ספיגה");
  });
  it("counts a coach's results", () => {
    expect(winsText(8)).toBe("8 ניצחונות");
    expect(winsText(1)).toBe("ניצחון אחד");
    expect(drawsText(4)).toBe("4 תיקו");
    expect(drawsText(1)).toBe("1 תיקו");
    expect(lossesText(6)).toBe("6 הפסדים");
    expect(lossesText(1)).toBe("הפסד אחד");
  });
  it("names every position of every sport, once", () => {
    const all = Object.values(POSITIONS_BY_SPORT).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual(Object.keys(POSITION_LABEL).sort());
    expect(POSITIONS_BY_SPORT.volleyball.map((p) => POSITION_LABEL[p])).toEqual([
      "ליברו",
      "קבלנים",
      "מוסרים",
      "חוסמי אמצע",
      "מצליבים",
    ]);
  });
  it("has the top scorer's word per sport", () => {
    expect(TOP_SCORER_LABEL.football).toBe("מלך השערים");
    expect(TOP_SCORER_LABEL.basketball).toBe("מלך הסלים");
    expect(TOP_SCORER_LABEL.volleyball).toBe("מלך הנקודות");
  });
});

describe("playersCountText", () => {
  it("counts players with one in words", () => {
    expect(playersCountText(14)).toBe("14 שחקנים");
    expect(playersCountText(1)).toBe("שחקן אחד");
  });
});

describe("titlesCountText", () => {
  it("is never one with a plural noun", () => {
    expect(titlesCountText(1)).toBe("תואר אחד");
    expect(titlesCountText(5)).toBe("5 תארים");
    expect(titlesCountText(1002)).toBe("1,002 תארים");
  });
});
