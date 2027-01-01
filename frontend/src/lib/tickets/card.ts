// What a ticket's or season card's tile says and where its press goes (T183).

import { NAMES } from "@/lib/collectibles/names";
import type { Picture } from "@/lib/collectibles/picture";
import { scoreText, shortDate } from "@/lib/format";
import { SPORT_LABEL } from "@/lib/labels";
import type { ViewerPicture } from "@/lib/picture-viewer/types";
import { paths } from "@/lib/routes";
import { dotted, type TileModel } from "@/lib/tile";
import type { Filters } from "./filters";
import { shownGame, type TicketRow } from "./select";
import { CARD_NAME, NO_GAME_NAME } from "./words";

export type TicketTile = TileModel & {
  /** The small copy the tile draws, or null: we do not hold the picture. */
  picture: Picture | null;
  /** The viewer's picture a press opens (`data-picture`); without it the link is followed. */
  view?: string;
};

type Pictures = { small: Picture; large: Picture } | null;

/** A card of several seasons says the one asked for, else the first and the last. */
function seasonsText(seasons: readonly string[], asked: string | null): string {
  const chosen = seasons.find((label) => label.replace("/", "-") === asked);
  const [first = "", last = first] = [seasons[0], seasons.at(-1)];
  return chosen ?? (first === last ? first : `${first}–${last}`);
}

/** The game's page; with no game, the large picture; with neither, no link. */
export function ticketTile(row: TicketRow, pictures: Pictures, filters?: Filters): TicketTile {
  const game = shownGame(row, filters);
  const base = {
    id: row.wiki_page_id,
    badges: [],
    numbers: [],
    fact: null,
    picture: pictures?.small ?? null,
  };
  const large = pictures?.large.src ?? null;
  if (row.kind === "season_card") {
    return {
      ...base,
      name: CARD_NAME,
      href: large,
      line: [SPORT_LABEL[row.sport]],
      side: { top: null, foot: [{ ltr: seasonsText(row.seasons, filters?.season ?? null) }] },
    };
  }
  const day = game?.played_on ?? row.played_on;
  const foot = day === null ? null : [{ ltr: shortDate(day) }];
  if (game === null) {
    return {
      ...base,
      name: NO_GAME_NAME,
      href: large,
      line: [],
      side: { top: null, foot },
    };
  }
  const top = game.score === null ? null : [{ ltr: scoreText(game.score) }];
  return {
    ...base,
    name: game.opponent,
    href: paths.game(row.sport, game.id),
    line: [game.competition],
    side: { top, foot, result: game.result },
  };
}

/** What the viewer says of a tile's picture: the tile's own words. A season card says its branch and
 * season under its "מנוי"; a ticket its opponent and score, its competition and date. */
export function ticketPicture(
  row: TicketRow,
  tile: TicketTile,
  { small, large }: NonNullable<Pictures>,
): ViewerPicture {
  const { top = null, foot = null } = tile.side ?? {};
  const card = row.kind === "season_card";
  return {
    title: NAMES[row.kind],
    heading: card ? tile.line : [tile.name, ...(top === null ? [] : [" ", ...top])],
    line: card ? (foot ?? []) : dotted([tile.line, foot ?? []].filter((words) => words.length > 0)),
    // With no game the tile leads to the large picture itself: there is no button.
    href: tile.href === large.src ? null : tile.href,
    small: small.src === large.src ? null : small.src,
    large,
  };
}
