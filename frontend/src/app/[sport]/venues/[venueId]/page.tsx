import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { VenueView } from "@/components/venue/venue-view";
import { getVenue } from "@/lib/api/client";
import { parseSport, parseVenueId } from "@/lib/params";
import { venueModel } from "@/lib/venue/model";

/** Validates the URL parameters, then fetches the place once per request (shared by the metadata
 * and the page). A bad sport or ID, or a place with no page in this sport: 404. */
const loadVenue = cache(async (sportParam: string, idParam: string) => {
  const sport = parseSport(sportParam);
  const id = parseVenueId(idParam);
  if (sport === null || id === null) notFound();
  const data = await getVenue(sport, id);
  if (data === null) notFound();
  return venueModel(data);
});

export async function generateMetadata(
  props: PageProps<"/[sport]/venues/[venueId]">,
): Promise<Metadata> {
  const { sport, venueId } = await props.params;
  return { title: (await loadVenue(sport, venueId)).pageTitle };
}

export default async function VenuePage(props: PageProps<"/[sport]/venues/[venueId]">) {
  const { sport, venueId } = await props.params;
  return <VenueView model={await loadVenue(sport, venueId)} />;
}
