import type { Metadata } from "next";
import { SongsView } from "@/components/songs/songs-view";
import { getSongs } from "@/lib/api/client";
import { parseFilters } from "@/lib/songs/filters";
import { songsModel } from "@/lib/songs/model";

export const metadata: Metadata = {
  title: "פורטל השירים",
  description:
    "שירי היציע, האולפן והאליפות של מכבי תל אביב: חיפוש לפי שם, מנגינה, זמר, עונה וארגון",
};

export default async function SongsRoute(props: PageProps<"/songs">) {
  const filters = parseFilters(await props.searchParams);
  const { songs } = await getSongs();
  return <SongsView model={songsModel(songs, filters)} />;
}
