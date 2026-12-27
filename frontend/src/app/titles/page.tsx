import type { Metadata } from "next";
import { TitlesPage } from "@/components/titles/titles-page";
import { getTitles } from "@/lib/api/client";

export const metadata: Metadata = {
  title: "תארים",
  description: "כמה תארים זכתה מכבי תל אביב בכדורגל, בכדורסל ובכדורעף, ומה היו התארים האחרונים",
};

export default async function TitlesRoute() {
  return <TitlesPage page={await getTitles()} />;
}
