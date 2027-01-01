import type { Metadata } from "next";
import { TicketsView } from "@/components/tickets/tickets-view";
import { getTickets } from "@/lib/api/client";
import { collectiblePicture } from "@/lib/collectibles/picture";
import { TICKETS_TITLE } from "@/lib/labels";
import { parseFilters } from "@/lib/tickets/filters";
import { ticketsModel } from "@/lib/tickets/model";
import { TICKETS_DESCRIPTION } from "@/lib/tickets/words";

export const metadata: Metadata = { title: TICKETS_TITLE, description: TICKETS_DESCRIPTION };

export default async function TicketsRoute(props: PageProps<"/tickets">) {
  const filters = parseFilters(await props.searchParams);
  // All three: the branch chips count every branch.
  const lists = await Promise.all([
    getTickets("football"),
    getTickets("basketball"),
    getTickets("volleyball"),
  ]);
  return <TicketsView model={ticketsModel(lists, filters, collectiblePicture)} />;
}
