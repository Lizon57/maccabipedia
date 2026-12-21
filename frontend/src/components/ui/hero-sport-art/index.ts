import type { ReactNode } from "react";
import type { Sport } from "@/lib/api/types";
import { basketballCourt } from "./basketball";
import { courtArt } from "./drawing";
import { footballCourt } from "./football";
import { volleyballCourt } from "./volleyball";

/** The faint court line-art behind the hero, one whole drawing per sport (T24), shared by every
 * hero of that sport. `null` = a plain band. A Record over Sport: handball fails `tsc` until it
 * is handled. */
export const SPORT_ART: Record<Sport, { landscape: ReactNode; portrait: ReactNode } | null> = {
  football: courtArt(footballCourt),
  basketball: courtArt(basketballCourt),
  volleyball: courtArt(volleyballCourt),
};
