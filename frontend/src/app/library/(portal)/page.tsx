import type { Metadata } from "next";
import { LibraryView } from "@/components/library/library-view";
import { getLibrary } from "@/lib/api/client";
import { libraryCover } from "@/lib/library/cover";
import { libraryModel, parseLibrarySport } from "@/lib/library/list";
import { LIBRARY_DESCRIPTION, LIBRARY_TITLE } from "@/lib/library/words";

export const metadata: Metadata = { title: LIBRARY_TITLE, description: LIBRARY_DESCRIPTION };

export default async function LibraryRoute(props: PageProps<"/library">) {
  const { sport } = await props.searchParams;
  const { items } = await getLibrary();
  return <LibraryView model={libraryModel(items, parseLibrarySport(sport), libraryCover)} />;
}
