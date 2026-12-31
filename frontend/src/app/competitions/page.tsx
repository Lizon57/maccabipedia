import type { Metadata } from "next";
import { CompetitionsView } from "@/components/competitions/competitions-view";
import { getCompetitions } from "@/lib/api/client";
import { competitionsModel } from "@/lib/competitions/model";
import { COMPETITIONS_DESCRIPTION, COMPETITIONS_TITLE } from "@/lib/competitions/words";
import { parsePortalAddress } from "@/lib/portal/filters";

export const metadata: Metadata = {
  title: COMPETITIONS_TITLE,
  description: COMPETITIONS_DESCRIPTION,
};

export default async function CompetitionsRoute(props: PageProps<"/competitions">) {
  const { sport } = parsePortalAddress(await props.searchParams);
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getCompetitions("football"),
    getCompetitions("basketball"),
    getCompetitions("volleyball"),
  ]);
  return (
    <CompetitionsView model={competitionsModel(sport, { football, basketball, volleyball })} />
  );
}
