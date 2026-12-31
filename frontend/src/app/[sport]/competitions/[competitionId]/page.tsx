import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CompetitionView } from "@/components/competition/competition-view";
import { getCompetition } from "@/lib/api/client";
import { competitionModel } from "@/lib/competition/model";
import { parseCompetitionId, parseSport } from "@/lib/params";

/** Validates the URL parameters, then fetches the competition once per request (shared by the
 * metadata and the page). A bad sport or ID, or a competition with no page in this sport: 404. */
const loadCompetition = cache(async (sportParam: string, idParam: string) => {
  const sport = parseSport(sportParam);
  const id = parseCompetitionId(idParam);
  if (sport === null || id === null) notFound();
  const data = await getCompetition(sport, id);
  if (data === null) notFound();
  return competitionModel(data);
});

export async function generateMetadata(
  props: PageProps<"/[sport]/competitions/[competitionId]">,
): Promise<Metadata> {
  const { sport, competitionId } = await props.params;
  return { title: (await loadCompetition(sport, competitionId)).pageTitle };
}

export default async function CompetitionPage(
  props: PageProps<"/[sport]/competitions/[competitionId]">,
) {
  const { sport, competitionId } = await props.params;
  return <CompetitionView model={await loadCompetition(sport, competitionId)} />;
}
