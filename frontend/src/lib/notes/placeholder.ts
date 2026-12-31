// The notes the pages show until the wiki's own are brought in (T103, owner): sample text at a few
// real places, so the design can be judged. The text says that it is a sample; it never states a
// fact. When real notes come, this file goes and the pages take their places from the API.
import type { TeamSide } from "../api/types";
import type { PeriodSeasons } from "../career/model";
import type { KindTab } from "../season/games";
import type { SquadModel } from "../season/squad";
import type { TablesModel } from "../season/tables";
import { numberNotes, type PageNotesModel } from "./notes";
import {
  COACH_PLACE,
  competitionPlace,
  playerPlace,
  sideCoachPlace,
  sideRowPlace,
  TABLE_PLACE,
} from "./places";

const TEXTS = [
  "הערה לדוגמה: כאן יבוא הסבר קצר, ואחריו המקור.",
  "מקור לדוגמה: שם העיתון, תאריך, עמוד.",
  "הערה ארוכה לדוגמה: לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית, גולר מונפרר סוברט לורם שבצק יהול.",
  "לורם איפסום דולור סיט אמט, ליבם סולגק.",
  "מקור לדוגמה: ספר, מחבר, עמוד.",
] as const;

/** The places that exist, each with a sample text. */
function sample(places: readonly (string | null | undefined)[]): PageNotesModel {
  const real = places.filter((place): place is string => place != null);
  return numberNotes(real.map((place, i) => ({ place, text: TEXTS[i % TEXTS.length] as string })));
}

/** The first coach, the first player of two positions, Maccabi's row of the first table and the
 * first competition of the games. */
export function seasonNotes(
  squad: SquadModel | null,
  tables: TablesModel | null,
  kinds: readonly KindTab[],
): PageNotesModel {
  const cards = (squad?.rows ?? []).flatMap((row) => row.cards.slice(0, 1));
  const players = [cards[1] ?? cards[0], cards.length > 2 ? cards.at(-1) : undefined];
  const coach = squad?.staff?.coaches[0];
  const competition = kinds[0]?.groups[0]?.competitionId;
  return sample([
    coach != null && coach.name !== null ? COACH_PLACE : null,
    ...players.map((card) => (card === undefined ? null : playerPlace(card.id))),
    (tables?.tables[0]?.maccabi ?? -1) >= 0 ? TABLE_PLACE : null,
    competition === undefined ? null : competitionPlace(competition),
  ]);
}

/** Two of the seasons of his career: the newest and the third. */
export function playerNotes(periods: readonly PeriodSeasons[]): PageNotesModel {
  const seasons = periods.flatMap((group) => group.seasons);
  return sample([seasons[0]?.key, seasons[2]?.key]);
}

type GameSide = {
  side: TeamSide;
  coach: string | null;
  rows: readonly { line: number; placeholder: boolean }[];
};

/** In each team's table: its coach, and the second player with a name. */
export function gameNotes(sides: readonly GameSide[]): PageNotesModel {
  return sample(
    sides.flatMap(({ side, coach, rows }) => {
      const row = rows.filter((line) => !line.placeholder)[1];
      return [
        coach === null ? null : sideCoachPlace(side),
        row === undefined ? null : sideRowPlace(side, row.line),
      ];
    }),
  );
}
