import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { LibraryItemView } from "@/components/library/item-view";
import { getLibraryItem } from "@/lib/api/client";
import { libraryCover } from "@/lib/library/cover";
import { libraryItemModel } from "@/lib/library/item";
import { parseLibraryId } from "@/lib/params";

/** Validates the address, then fetches the item once per request (shared by the metadata and the
 * page). A malformed ID or an unknown item: 404. */
const loadItem = cache(async (idParam: string) => {
  const id = parseLibraryId(idParam);
  if (id === null) notFound();
  const page = await getLibraryItem(id);
  if (page === null) notFound();
  return libraryItemModel(page, libraryCover);
});

export async function generateMetadata(props: PageProps<"/library/[itemId]">): Promise<Metadata> {
  const { itemId } = await props.params;
  const { pageTitle, description } = await loadItem(itemId);
  return { title: pageTitle, description };
}

export default async function LibraryItemRoute(props: PageProps<"/library/[itemId]">) {
  const { itemId } = await props.params;
  return <LibraryItemView model={await loadItem(itemId)} />;
}
