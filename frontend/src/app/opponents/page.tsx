import type { Metadata } from "next";
import { PortalView } from "@/components/ui/portal/portal-view";
import { Stripes } from "@/components/ui/tile/stripes";
import { getOpponents } from "@/lib/api/client";
import { OPPONENTS_WORDS } from "@/lib/labels";
import { opponentsModel } from "@/lib/opponents/model";
import { parsePortalAddress } from "@/lib/portal/filters";

export const metadata: Metadata = {
  title: OPPONENTS_WORDS.title,
  description:
    "כל היריבות של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: כמה משחקים, המאזן, המדינה והשנים",
};

export default async function OpponentsRoute(props: PageProps<"/opponents">) {
  const filters = parsePortalAddress(await props.searchParams);
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getOpponents("football"),
    getOpponents("basketball"),
    getOpponents("volleyball"),
  ]);
  return (
    <PortalView
      model={opponentsModel(filters, { football, basketball, volleyball })}
      groundOf={() => <Stripes />}
    />
  );
}
