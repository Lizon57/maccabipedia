// The squad's rows as small data (T150), by the way of `games-data.ts`: Next sends every
// server-drawn block twice (as HTML, and as data for the browser); a drawn player card is big, a
// tuple is small. The words are sent ready made: the code that writes them stays on the server.
// The browser imports this file: no values from `squad.ts` (types only).
import { playersCountText } from "../labels";
import type { IconKind } from "../legend";
import type { FewGamesLine, PlayerCardModel, PositionRowModel, Words } from "./squad";

/** A text; with its phone form when that differs. */
type PackedWords = string | [full: string, short: string];

/** One card: id, name, address, shirt number, games, goals or points, clean sheets, height, icons,
 * 1 for the top scorer; what a player does not have is null, and left out at the end. */
export type PackedPlayer = [
  id: number,
  name: string,
  href: string | null,
  number: number | null,
  games: PackedWords,
  scored?: string | null,
  clean?: PackedWords | null,
  height?: [value: string, unit: string] | null,
  icons?: IconKind[] | null,
  topScorer?: 1 | null,
  origin?: PlayerCardModel["origin"],
];

export type PackedPosition = {
  key: string;
  title: string;
  count: PackedWords;
  cards: PackedPlayer[];
  few: FewGamesLine | null;
};

const packWords = ({ full, short }: Words): PackedWords => (full === short ? full : [full, short]);

function unpackWords(words: PackedWords): Words {
  return typeof words === "string"
    ? { full: words, short: words }
    : { full: words[0], short: words[1] };
}

function packPlayer(card: PlayerCardModel): PackedPlayer {
  const row: PackedPlayer = [
    card.id,
    card.name,
    card.href,
    card.number,
    packWords(card.games),
    card.scored,
    card.clean && packWords(card.clean),
    card.height && [card.height.value, card.height.unit],
    card.icons.length > 0 ? card.icons : null,
    card.topScorer ? 1 : null,
    card.origin,
  ];
  while (row.length > 5 && row[row.length - 1] === null) row.pop();
  return row;
}

/** On the server: the rows of the squad's model as data. */
export function packSquad(rows: readonly PositionRowModel[]): PackedPosition[] {
  return rows.map(({ key, title, count, cards, few }) => ({
    key,
    title,
    count: packWords(count),
    cards: cards.map(packPlayer),
    few,
  }));
}

function unpackPlayer(row: PackedPlayer): PlayerCardModel {
  const [id, name, href, number, games, scored, clean, height, icons, topScorer, origin] = row;
  return {
    id,
    name,
    href,
    number,
    games: unpackWords(games),
    scored: scored ?? null,
    clean: clean ? unpackWords(clean) : null,
    height: height ? { value: height[0], unit: height[1] } : null,
    icons: icons ?? [],
    topScorer: topScorer === 1,
    origin: origin ?? null,
  };
}

/** A position with the players of one origin alone, its count after them; null: none of them. */
export function ofOrigin(
  row: PositionRowModel,
  origin: PlayerCardModel["origin"],
): PositionRowModel | null {
  if (origin === null) return row;
  const cards = row.cards.filter((card) => card.origin === origin);
  const items = row.few?.items.filter((item) => item.origin === origin) ?? [];
  const total = cards.length + items.length;
  if (total === 0) return null;
  return {
    ...row,
    count: { full: playersCountText(total), short: String(total) },
    cards,
    few: row.few === null || items.length === 0 ? null : { ...row.few, items },
  };
}

/** In the browser: a position back into its model. */
export function unpackPosition(position: PackedPosition): PositionRowModel {
  return {
    ...position,
    count: unpackWords(position.count),
    cards: position.cards.map(unpackPlayer),
  };
}
