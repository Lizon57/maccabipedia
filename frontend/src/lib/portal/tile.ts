// A club's or a place's tile (T54). The scoreboard: its games, where and when; wins, draws and
// losses; the biggest win. The poster: its games, large, and its wins with their share. Pure.
import type { GamesRow, Sport } from "../api/types";
import { formatNumber, scoreText } from "../format";
import {
  BIGGEST_WIN_PREFIX,
  gamesText,
  gamesWord,
  NEVER_WON_TEXT,
  noResultText,
  TILE_DRAWS_WORD,
  tileLossesWord,
  tileWinsWord,
  winsText,
} from "../labels";
import { dotted, type TileLook, type TileModel, type TileNumber, type Words } from "../tile";
import { yearsOf } from "../years";

const number = (count: number, word: string): TileNumber => ({ value: formatNumber(count), word });

function factOf({ record, biggest_win }: GamesRow, sport: Sport): Words | null {
  if (record.wins === 0) return [NEVER_WON_TEXT];
  // Volleyball's is nearly always 3:0 (the owner). The others have none when every win is technical.
  if (sport === "volleyball" || biggest_win === null) return null;
  const year = biggest_win.played_on.slice(0, 4);
  return [BIGGEST_WIN_PREFIX, { ltr: scoreText(biggest_win.score) }, " (", { ltr: year }, ")"];
}

/** The wins and their share of the games with a known result. */
function winsLine({ record }: GamesRow): Words {
  if (record.wins === 0) return [NEVER_WON_TEXT];
  const share = Math.round((record.wins / (record.games - record.no_result)) * 100);
  return [`${winsText(record.wins)}, `, { ltr: `${share}%` }];
}

/** "1962–2026", after the games and the place. */
function scoreboardLine({ record, first_year, last_game }: GamesRow, place: string | null): Words {
  const years = yearsOf(first_year, Number(last_game.slice(0, 4)), false);
  return dotted([
    [gamesText(record.games)],
    ...(place === null ? [] : [[place]]),
    [{ ltr: years.text }],
    ...(record.no_result === 0 ? [] : [[noResultText(record.no_result)]]),
  ]);
}

/** `place`: the country abroad, the city; null to say none. */
export function gamesTile(
  row: GamesRow,
  sport: Sport,
  place: string | null,
  href: string | null,
  look: TileLook,
): TileModel {
  const { record } = row;
  const tile = { id: row.id, name: row.name, href, badges: [] };
  if (look === "poster") {
    return {
      ...tile,
      line: winsLine(row),
      numbers: [number(record.games, gamesWord(record.games))],
      fact: null,
    };
  }
  return {
    ...tile,
    line: scoreboardLine(row, place),
    numbers: [
      number(record.wins, tileWinsWord(record.wins)),
      // football always has its draws box; the others only when there was one
      ...(sport === "football" || record.draws > 0 ? [number(record.draws, TILE_DRAWS_WORD)] : []),
      number(record.losses, tileLossesWord(record.losses)),
    ],
    fact: factOf(row, sport),
  };
}
