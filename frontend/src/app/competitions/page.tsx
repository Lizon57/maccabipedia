import type { Metadata } from "next";
import { CompetitionsView } from "@/components/competitions/competitions-view";
import { getCompetitions } from "@/lib/api/client";
import { competitionsModel } from "@/lib/competitions/model";
import { COMPETITIONS_DESCRIPTION, COMPETITIONS_TITLE } from "@/lib/competitions/words";
import { parsePortalAddress } from "@/lib/portal/filters";
import { firstValue, readOneOf } from "@/lib/query";

export const metadata: Metadata = {
  title: COMPETITIONS_TITLE,
  description: COMPETITIONS_DESCRIPTION,
};

export default async function CompetitionsRoute(props: PageProps<"/competitions">) {
  const query = await props.searchParams;
  const { sport, kind } = parsePortalAddress(query);
  const sort = readOneOf(["won"] as const, firstValue(query, "sort"));
  // All three: the banner has a slide a branch.
  const [football, basketball, volleyball] = await Promise.all([
    getCompetitions("football"),
    getCompetitions("basketball"),
    getCompetitions("volleyball"),
  ]);
  return (
    <CompetitionsView
      model={competitionsModel({ sport, kind, sort }, { football, basketball, volleyball })}
    />
  );
}
