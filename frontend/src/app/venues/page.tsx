import type { Metadata } from "next";
import { VenuesView } from "@/components/venues/venues-view";
import { getVenues } from "@/lib/api/client";
import { VENUES_WORDS } from "@/lib/labels";
import { parsePortalAddress } from "@/lib/portal/filters";
import { venuesModel } from "@/lib/venues/model";

export const metadata: Metadata = {
  title: VENUES_WORDS.title,
  description:
    "כל המגרשים והאולמות שבהם שיחקה מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: הבתים של מכבי, כמה משחקים והמאזן בכל מקום",
};

export default async function VenuesRoute(props: PageProps<"/venues">) {
  const filters = parsePortalAddress(await props.searchParams);
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getVenues("football"),
    getVenues("basketball"),
    getVenues("volleyball"),
  ]);
  return <VenuesView model={venuesModel(filters, { football, basketball, volleyball })} />;
}
