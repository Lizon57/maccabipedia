import type { Metadata } from "next";
import { connection } from "next/server";
import { NotFoundCard } from "@/components/ui/waiting/not-found-card";
import { knownPages, siteHealth } from "@/lib/api/site-state";
import { wayOnLinks } from "@/lib/nav";

// The same words as `NOT_FOUND_TITLE`: a client file's values cannot be read on the server.
export const metadata: Metadata = { title: "העמוד לא נמצא" };

/** Next draws it beside every page, so it asks the API for nothing: the list of pages is the gate's own. */
export default async function NotFound() {
  await connection(); // as the home page: the build must not ask for the API
  return <NotFoundCard links={wayOnLinks(await knownPages(await siteHealth()))} />;
}
