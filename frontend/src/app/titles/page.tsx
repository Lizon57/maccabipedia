import type { Metadata } from "next";
import { TitlesView } from "@/components/titles/titles-view";
import { getTitles } from "@/lib/api/client";
import { parseTitlesFilters } from "@/lib/titles/filters";
import { titlesModel } from "@/lib/titles/model";

export const metadata: Metadata = {
  title: "תארים",
  description: "כמה תארים זכתה מכבי תל אביב בכדורגל, בכדורסל ובכדורעף, ומה היו התארים האחרונים",
};

export default async function TitlesRoute(props: PageProps<"/titles">) {
  const [titles, query] = await Promise.all([getTitles(), props.searchParams]);
  return <TitlesView model={titlesModel(titles, parseTitlesFilters(query))} />;
}
