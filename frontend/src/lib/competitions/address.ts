// What the competitions list is asked for (T200): the portals' names, and an order of its own. Names
// only: every page can lead here (`routes.ts`).
import type { PortalAddress } from "../portal/address";

export type CompetitionsAddress = Pick<PortalAddress, "sport" | "kind"> & {
  /** Most titles first; most games is the usual. */
  sort?: "won" | null;
};
