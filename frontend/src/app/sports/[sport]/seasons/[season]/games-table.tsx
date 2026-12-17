import type { GameSummary } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { HOME_AWAY_LABEL, resultText, UNKNOWN } from "@/lib/labels";

export function GamesTable({ games }: { games: GameSummary[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>תאריך</th>
          <th>מסגרת</th>
          <th>שלב</th>
          <th>יריבה</th>
          <th>בית/חוץ</th>
          <th>תוצאה</th>
          <th>מגרש</th>
        </tr>
      </thead>
      <tbody>
        {games.map((game) => (
          <tr key={game.id} data-game-id={game.id}>
            <td>{formatDate(game.played_on)}</td>
            <td>{game.competition.name}</td>
            <td>{game.fixture ?? UNKNOWN}</td>
            <td>{game.opponent.name}</td>
            <td>{HOME_AWAY_LABEL[game.home_away]}</td>
            <td>
              {game.score ? (
                <>
                  <span dir="ltr">
                    {game.score.maccabi}:{game.score.opponent}
                  </span>{" "}
                  {resultText(game)}
                </>
              ) : (
                UNKNOWN
              )}
            </td>
            <td>{game.venue?.name ?? UNKNOWN}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
