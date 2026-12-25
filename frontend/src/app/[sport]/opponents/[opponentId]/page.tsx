import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { OpponentView } from "@/components/opponent/opponent-view";
import { getOpponent } from "@/lib/api/client";
import { opponentModel } from "@/lib/opponent/model";
import { parseOpponentId, parseSport } from "@/lib/params";

/** Validates the URL parameters, then fetches the club once per request (shared by the metadata
 * and the page). A bad sport or ID, or a club with no page in this sport: 404. */
const loadOpponent = cache(async (sportParam: string, idParam: string) => {
  const sport = parseSport(sportParam);
  const id = parseOpponentId(idParam);
  if (sport === null || id === null) notFound();
  const data = await getOpponent(sport, id);
  if (data === null) notFound();
  return opponentModel(data);
});

export async function generateMetadata(
  props: PageProps<"/[sport]/opponents/[opponentId]">,
): Promise<Metadata> {
  const { sport, opponentId } = await props.params;
  return { title: (await loadOpponent(sport, opponentId)).pageTitle };
}

export default async function OpponentPage(props: PageProps<"/[sport]/opponents/[opponentId]">) {
  const { sport, opponentId } = await props.params;
  return <OpponentView model={await loadOpponent(sport, opponentId)} />;
}
