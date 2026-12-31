// The season's games as small data (T84): the server packs each card into a short tuple, the
// browser unpacks it into the card's model. Next sends every server-drawn block twice (as HTML,
// and as data for the browser); a drawn card is big, a tuple is small. Texts (date, stage) are sent
// ready made: gzip folds them, and the code that writes them stays on the server. The spoken result
// of a plain game is written here from its score (T150); only another one is sent.
// The browser imports this file: values only from `labels`, `format` and `routes` (the shell holds them already),
// never from `game-card.ts` or `games.ts` (types only).
import type { Sport } from "../api/types";
import { scoreText } from "../format";
import type { GameCardEdge, GameCardModel } from "../game-card";
import { MACCABI_NAME, RESULT_LABEL, UNKNOWN } from "../labels";
import { links } from "../routes";
import type { KindTab } from "./games";

/** One card: id, date, stage, opponent's name, Maccabi's score, the opponent's score, the bottom
 * edge, 1 when Maccabi's row is on top; then the technical/penalties mark of the winner, the title
 * words, and the spoken result when it is not the plain one, each null or left out when there is
 * none. */
export type PackedCard = [
  id: number,
  date: string,
  stage: string | null,
  opponent: string,
  maccabi: number | null,
  against: number | null,
  edge: GameCardEdge,
  maccabiOnTop: 0 | 1,
  decided?: string | null,
  title?: string | null,
  spoken?: string | null,
];

export type PackedGroup = {
  id: number;
  name: string;
  href: string | null;
  count: string;
  cards: PackedCard[];
};
export type PackedKind = { kind: KindTab["kind"]; label: string; groups: PackedGroup[] };

/** "3:2 ניצחון": what most games say; null with no score. A plain edge with a score is a draw. */
function plainSpoken(
  maccabi: number | null,
  against: number | null,
  edge: GameCardEdge,
): string | null {
  if (maccabi === null || against === null) return null;
  const result = RESULT_LABEL[edge === "plain" ? "draw" : edge];
  return `${scoreText({ maccabi, opponent: against })} ${result}`;
}

function packCard(card: GameCardModel): PackedCard {
  const [top, bottom] = card.rows;
  const maccabiOnTop = top.name === MACCABI_NAME;
  const [maccabi, other] = maccabiOnTop ? [top, bottom] : [bottom, top];
  const decided = maccabi.decided ?? other.decided;
  const row: PackedCard = [
    card.id,
    card.date,
    card.stage,
    other.name,
    maccabi.score,
    other.score,
    card.edge,
    maccabiOnTop ? 1 : 0,
    decided,
    card.title,
    card.spoken === plainSpoken(maccabi.score, other.score, card.edge) ? null : card.spoken,
  ];
  // Trailing nulls are left out: most games have none of the three.
  while (row.length > 8 && row[row.length - 1] === null) row.pop();
  return row;
}

/** On the server: the games model as data. `count` is the heading's words ("12 משחקים"). */
export function packGames(
  kinds: readonly KindTab[],
  countText: (count: number) => string,
): PackedKind[] {
  return kinds.map(({ kind, label, groups }) => ({
    kind,
    label,
    groups: groups.map((group) => ({
      id: group.competitionId,
      name: group.name,
      href: group.href,
      count: countText(group.count),
      cards: group.cards.map(packCard),
    })),
  }));
}

/** In the browser: a tuple back into the card's model. */
export function unpackCard(row: PackedCard, sport: Sport): GameCardModel {
  const [id, date, stage, opponent, maccabi, against, edge, maccabiOnTop] = row;
  const decided = row[8] ?? null;
  const title = row[9] ?? null;
  const spoken = row[10] ?? plainSpoken(maccabi, against, edge) ?? "";
  const maccabiRow = {
    name: MACCABI_NAME,
    unknown: false,
    score: maccabi,
    winner: edge === "win",
    decided: edge === "win" ? decided : null,
    trophy: title !== null,
  };
  const opponentRow = {
    name: opponent,
    unknown: opponent === UNKNOWN,
    score: against,
    winner: edge === "loss",
    decided: edge === "loss" ? decided : null,
    trophy: false,
  };
  return {
    id,
    href: links.game(sport, id),
    date,
    stage,
    rows: maccabiOnTop === 1 ? [maccabiRow, opponentRow] : [opponentRow, maccabiRow],
    title,
    edge,
    spoken,
  };
}
