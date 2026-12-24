import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SongView } from "@/components/song/song-view";
import { getSong } from "@/lib/api/client";
import type { SongPage } from "@/lib/api/types";
import { parseSongId } from "@/lib/params";
import { pageDescription, pageTitle } from "@/lib/song/model";

/** Validates the address, then fetches the song once per request (shared by the metadata and the
 * page). A malformed ID or an unknown song: 404. */
const loadSong = cache(async (idParam: string): Promise<SongPage> => {
  const id = parseSongId(idParam);
  if (id === null) notFound();
  const page = await getSong(id);
  if (page === null) notFound();
  return page;
});

export async function generateMetadata(props: PageProps<"/songs/[songId]">): Promise<Metadata> {
  const { songId } = await props.params;
  const page = await loadSong(songId);
  return { title: pageTitle(page), description: pageDescription(page) };
}

export default async function SongPageRoute(props: PageProps<"/songs/[songId]">) {
  const { songId } = await props.params;
  return <SongView page={await loadSong(songId)} />;
}
