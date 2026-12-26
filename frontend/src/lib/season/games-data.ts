// The season's games as small data (T84): the server packs each card into a short tuple, the
// browser unpacks it into the card's model. Next sends every server-drawn block twice (as HTML,
// and as data for the browser); a drawn card is big, a tuple is small. Texts (date, stage, spoken)
// are sent ready made: gzip folds them, and the code that writes them stays on the server.
// The browser imports this file: values only from `labels` and `routes` (the shell holds them already),
// never from `game-card.ts` or `games.ts` (types only).
import type { Sport } from "../api/types";
import type { GameCardEdge, GameCardModel } from "../game-card";
import { MACCABI_NAME, UNKNOWN } from "../labels";
import { links } from "../routes";
import type { KindTab } from "./games";

/** One card: id, date, stage, opponent's name, Maccabi's score, the opponent's score, the bottom
 * edge, 1 when Maccabi's row is on top, the spoken result; then the technical/penalties mark of the
 * winner and the title words, each null or left out when there is none. */
export type PackedCard = [
  id: number,
  date: string,
  stage: string | null,
  opponent: string,
  maccabi: number | null,
  against: number | null,
  edge: GameCardEdge,
  maccabiOnTop: 0 | 1,
  spoken: string,
  decided?: string | null,
  title?: string | null,
];

export type PackedGroup = { id: number; name: string; count: string; cards: PackedCard[] };
export type PackedKind = { kind: KindTab["kind"]; label: string; groups: PackedGroup[] };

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
    card.spoken,
    decided,
    card.title,
  ];
  // Trailing nulls are left out: most games have neither.
  while (row.length > 9 && row[row.length - 1] === null) row.pop();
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
      count: countText(group.count),
      cards: group.cards.map(packCard),
    })),
  }));
}

/** In the browser: a tuple back into the card's model. */
export function unpackCard(row: PackedCard, sport: Sport): GameCardModel {
  const [id, date, stage, opponent, maccabi, against, edge, maccabiOnTop, spoken] = row;
  const decided = row[9] ?? null;
  const title = row[10] ?? null;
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
