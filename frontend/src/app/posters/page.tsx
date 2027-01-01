import type { Metadata } from "next";
import { TicketsView } from "@/components/tickets/tickets-view";
import { getPosters } from "@/lib/api/client";
import { collectiblePicture } from "@/lib/collectibles/picture";
import { parseFilters } from "@/lib/tickets/filters";
import { ticketsModel } from "@/lib/tickets/model";
import { PORTALS } from "@/lib/tickets/portals";

const { title, description, kinds } = PORTALS.posters;

export const metadata: Metadata = { title, description };

export default async function PostersRoute(props: PageProps<"/posters">) {
  const filters = parseFilters(await props.searchParams, kinds);
  // All three: the branch chips count every branch.
  const lists = await Promise.all([
    getPosters("football"),
    getPosters("basketball"),
    getPosters("volleyball"),
  ]);
  return <TicketsView model={ticketsModel(lists, filters, collectiblePicture, "posters")} />;
}
