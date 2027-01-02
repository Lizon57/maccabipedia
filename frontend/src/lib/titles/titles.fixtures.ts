import type {
  GameSummary,
  LatestTitle,
  PlayerTitles,
  Sport,
  SportTitles,
  TitlesPage,
} from "@/lib/api/types";

export function game(changes: Partial<GameSummary> = {}): GameSummary {
  return {
    id: 7,
    played_on: "2026-11-09",
    kickoff: null,
    competition: { id: 1, name: "גביע ווינר סל", official: true, kind: "other" },
    fixture: null,
    opponent: { id: 3, name: "הפועל תל אביב" },
    home_away: "home",
    venue: { id: 4, name: "היכל טוטו" },
    score: { maccabi: 86, opponent: 75 },
    result: "win",
    awarded: null,
    penalties: null,
    title: "trophy",
    ...changes,
  };
}

const wins = (labels: string[]) =>
  labels.map((label) => ({ label, slug: label.replace("/", "-") }));

function sport(
  name: Sport,
  groups: [string, number, SportTitles["groups"][number]["cup"]][],
  promotions: string[] = [],
): SportTitles {
  return {
    sport: name,
    count: groups.reduce((sum, [, count]) => sum + count, 0),
    groups: groups.map(([title, count, cup]) => ({
      title: cup === "plate" ? "championship" : "trophy",
      name: title,
      cup,
      wins: wins(
        Array.from({ length: count }, (_, i) => `${2025 - i}/${String(26 - i).slice(-2)}`),
      ),
    })),
    promotions: wins(promotions),
  };
}

export function latest(changes: Partial<LatestTitle> = {}): LatestTitle {
  return {
    sport: "basketball",
    name: "גביע ווינר סל",
    cup: "other",
    label: "2026/27",
    slug: "2026-27",
    game: game(),
    ...changes,
  };
}

/** Football 3 + 2 titles, basketball 4 + 1 + 1, volleyball 2 + 1 + 1 and two promotions. */
export function titlesPage(changes: Partial<TitlesPage> = {}): TitlesPage {
  return {
    sports: [
      sport("football", [
        ["אליפות המדינה", 3, "plate"],
        ["גביע המדינה", 2, "state_cup"],
      ]),
      sport("basketball", [
        ["אליפות המדינה", 4, "plate"],
        ["גביע המדינה", 1, "state_cup"],
        ["גביע ווינר והליגה", 1, "other"],
      ]),
      sport(
        "volleyball",
        [
          ["אליפות המדינה", 2, "plate"],
          ["גביע המדינה", 1, "state_cup"],
          ["גביע אטקין", 1, "other"],
        ],
        ["2008/09", "1987/88"],
      ),
    ],
    latest: [latest()],
    ...changes,
  };
}

/** A branch where nobody has a title: the cabinet's tests are of the shelves. */
export const noTitled = (sport: Sport): PlayerTitles => ({
  sport,
  count: 0,
  players: [],
  cups: [],
  decades: [],
});
