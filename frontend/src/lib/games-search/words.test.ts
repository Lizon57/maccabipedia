import { expect, it } from "vitest";
import { parseGamesAddress } from "./filters";
import { inName, moreGamesText, sentenceParts } from "./words";

const say = (parts: ReturnType<typeof sentenceParts>) =>
  parts.map((part) => [part.before, part.word].filter(Boolean).join(" ")).join(" ");

it("says only what is chosen, in one order", () => {
  expect(say(sentenceParts(parseGamesAddress({}), {}))).toBe("בכדורגל");
  const filters = parseGamesAddress({
    result: "win",
    competition: "17",
    opponent: "595",
    stage: "semi",
    place: "away",
    venue: "1",
    margin: "big",
    decade: "1990",
    coach: "2",
  });
  const names = {
    opponent: "הפועל תל אביב",
    competition: "ליגת העל",
    venue: "אצטדיון בלומפילד",
    coach: "אברהם גרנט",
  };
  expect(say(sentenceParts(filters, names))).toBe(
    "בכדורגל נגד הפועל תל אביב בליגת העל בשלב חצי הגמר בחוץ באצטדיון בלומפילד שנגמרו בניצחון " +
      "בהפרש 3 שערים ומעלה בשנות ה־90 כשהמאמן היה אברהם גרנט",
  );
});

it("says the season, the kind and the margin in the sport's words", () => {
  const filters = parseGamesAddress({
    sport: "basketball",
    kind: "cup",
    season: "1976-77",
    margin: "close",
  });
  expect(say(sentenceParts(filters, { season: "1976/77" }))).toBe(
    "בכדורסל בגביע המדינה בהפרש עד 5 נקודות בעונת 1976/77",
  );
});

it("leaves out a named filter whose name is not known", () => {
  expect(say(sentenceParts(parseGamesAddress({ opponent: "595" }), {}))).toBe("בכדורגל");
});

it("puts 'ב' before a name", () => {
  expect(inName("הליגה הארצית")).toBe("בליגה הארצית");
  expect(inName("היכל מנורה")).toBe("בהיכל מנורה");
  expect(inName("הסופרקאפ הישראלי")).toBe("בסופרקאפ הישראלי");
  expect(inName("יורוליג")).toBe("ביורוליג");
  expect(inName("CEV CUP")).toBe("ב־CEV CUP");
  expect(inName("המגרש העירוני ביפו")).toBe("במגרש העירוני ביפו");
  expect(inName("המרכז הספורטיבי ספירוס קיפריאנו")).toBe("במרכז הספורטיבי ספירוס קיפריאנו");
  expect(inName("הקריה")).toBe("בקריה");
  expect(inName("ההיכל האולימפי אליניקו")).toBe("בהיכל האולימפי אליניקו");
  // part of the name: kept
  for (const name of ["הרצליה", "הוד השרון", "הר הכרמל", "הדר יוסף", "הפועל רחובות"]) {
    expect(inName(name)).toBe(`ב${name}`);
  }
});

it("says how many more games a press shows", () => {
  expect(moreGamesText(30, 1208)).toBe("עוד 30 מתוך 1,208");
  expect(moreGamesText(30, 7)).toBe("עוד 7 מתוך 7");
});
