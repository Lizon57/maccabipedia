import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { UNAVAILABLE_TITLE, Unavailable } from "@/components/ui/waiting/unavailable";
import { developerNote, UNAVAILABLE_HEADER, unavailableState } from "@/lib/api/gate";

export const metadata: Metadata = { title: UNAVAILABLE_TITLE };

/** Only the proxy reaches this page, by a rewrite that answers 503 (it sets the header). Asked
 * for directly, with the API up, it is a 404 like any unknown address. */
export default async function UnavailablePage() {
  const state = unavailableState((await headers()).get(UNAVAILABLE_HEADER));
  if (state === null) notFound();
  return (
    <Unavailable note={process.env.NODE_ENV === "development" ? developerNote(state) : undefined} />
  );
}
