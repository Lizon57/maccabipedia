import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabinetPage } from "@/components/titles/cabinet-page";
import { getTitles } from "@/lib/api/client";
import { SPORT_LABEL } from "@/lib/labels";
import { parseSport } from "@/lib/params";
import { cabinetModel } from "@/lib/titles/model";

export async function generateMetadata(props: PageProps<"/[sport]/titles">): Promise<Metadata> {
  const sport = parseSport((await props.params).sport);
  if (sport === null) notFound();
  return {
    title: `ארון התארים: ${SPORT_LABEL[sport]}`,
    description: `כל התארים הרשמיים של מכבי תל אביב ב${SPORT_LABEL[sport]}, גביע לכל זכייה`,
  };
}

export default async function CabinetRoute(props: PageProps<"/[sport]/titles">) {
  const sport = parseSport((await props.params).sport);
  if (sport === null) notFound();
  return <CabinetPage cabinet={cabinetModel(await getTitles(), sport)} />;
}
