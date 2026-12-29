import type { Metadata } from "next";
import { OpponentsView } from "@/components/opponents/opponents-view";
import { getOpponents } from "@/lib/api/client";
import { OPPONENTS_TITLE } from "@/lib/labels";
import { parseOpponentsAddress } from "@/lib/opponents/address";
import { opponentsModel } from "@/lib/opponents/model";

export const metadata: Metadata = {
  title: OPPONENTS_TITLE,
  description:
    "כל היריבות של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: כמה משחקים, המאזן, המדינה והשנים",
};

export default async function OpponentsRoute(props: PageProps<"/opponents">) {
  const filters = parseOpponentsAddress(await props.searchParams);
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getOpponents("football"),
    getOpponents("basketball"),
    getOpponents("volleyball"),
  ]);
  return <OpponentsView model={opponentsModel(filters, { football, basketball, volleyball })} />;
}
