import type { Metadata } from "next";
import { SongsPage } from "@/components/songs/songs-page";
import { getSongs } from "@/lib/api/client";
import { parseFilters } from "@/lib/songs/filters";

export const metadata: Metadata = {
  title: "פורטל השירים",
  description:
    "שירי היציע, האולפן והאליפות של מכבי תל אביב: חיפוש לפי שם, מנגינה, זמר, עונה וארגון",
};

export default async function SongsRoute(props: PageProps<"/songs">) {
  const filters = parseFilters(await props.searchParams);
  const { songs } = await getSongs();
  return <SongsPage rows={songs} filters={filters} />;
}
