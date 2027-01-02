import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CoachView } from "@/components/coach/coach-view";
import { getCoach } from "@/lib/api/client";
import { coachModel } from "@/lib/coach/model";
import { libraryCover } from "@/lib/library/cover";
import { parsePlayerId } from "@/lib/params";
import { israelToday } from "@/lib/today";

/** Validates the address, then fetches the coach once per request (shared by the metadata and the
 * page). A malformed ID, or no page for him (no official game as head coach): 404. */
const loadCoach = cache(async (idParam: string) => {
  const id = parsePlayerId(idParam);
  if (id === null) notFound();
  const page = await getCoach(id);
  if (page === null) notFound();
  return coachModel(page, israelToday(), libraryCover);
});

export async function generateMetadata(props: PageProps<"/coaches/[coachId]">): Promise<Metadata> {
  const { coachId } = await props.params;
  return { title: (await loadCoach(coachId)).pageTitle };
}

export default async function CoachPageRoute(props: PageProps<"/coaches/[coachId]">) {
  const { coachId } = await props.params;
  return <CoachView model={await loadCoach(coachId)} />;
}
