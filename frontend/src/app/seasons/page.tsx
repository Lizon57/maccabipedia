import type { Metadata } from "next";
import { SeasonsView } from "@/components/seasons/seasons-view";
import { getSeasons } from "@/lib/api/client";
import { SEASONS_TITLE } from "@/lib/labels";
import { parseSeasonsAddress } from "@/lib/seasons/address";
import { seasonsModel } from "@/lib/seasons/model";

export const metadata: Metadata = {
  title: SEASONS_TITLE,
  description: "כל העונות של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: תמונות הקבוצה, התארים והמאזן",
};

export default async function SeasonsRoute(props: PageProps<"/seasons">) {
  const address = parseSeasonsAddress(await props.searchParams);
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getSeasons("football"),
    getSeasons("basketball"),
    getSeasons("volleyball"),
  ]);
  return <SeasonsView model={seasonsModel(address, { football, basketball, volleyball })} />;
}
