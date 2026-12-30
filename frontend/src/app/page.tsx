import { connection } from "next/server";
import { BoardView } from "@/components/home/board-view";
import { knownPages, siteHealth } from "@/lib/api/site-state";
import { boardModel } from "@/lib/home/board";

/** The progress board (T158), until the real home page (T33). It asks the API for nothing: the list of
 * pages is the gate's own, and without it the board stands with no counts. */
export default async function HomePage() {
  await connection(); // the build must not ask for the API: it would log it as down
  return <BoardView model={boardModel(await knownPages(await siteHealth()))} />;
}
