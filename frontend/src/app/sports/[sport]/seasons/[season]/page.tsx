import { notFound } from "next/navigation";
import { getSeasonGames } from "@/lib/api/client";
import { SPORT_LABEL } from "@/lib/labels";
import { isSeasonSlug, parseSport } from "@/lib/params";
import { GamesTable } from "./games-table";

export default async function SeasonPage({
  params,
}: {
  params: Promise<{ sport: string; season: string }>;
}) {
  const { sport: sportParam, season: seasonParam } = await params;
  const sport = parseSport(sportParam);
  if (sport === null || !isSeasonSlug(seasonParam)) notFound();

  // An ApiError is not caught on purpose: Next shows its error page (500).
  const data = await getSeasonGames(sport, seasonParam);
  if (data === null) notFound();

  const { season, record, games } = data;
  return (
    <main>
      <h1>
        {SPORT_LABEL[sport]} — עונת {season.label}
      </h1>
      <p>
        משחקים: {record.games}, ניצחונות: {record.wins}, תיקו: {record.draws}, הפסדים:{" "}
        {record.losses}, ללא תוצאה: {record.no_result}, זכות:חובה{" "}
        <span dir="ltr">
          {record.scored}:{record.conceded}
        </span>
      </p>
      <GamesTable games={games} />
    </main>
  );
}
