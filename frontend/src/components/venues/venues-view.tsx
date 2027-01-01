import { PortalView } from "@/components/ui/portal/portal-view";
import { Court, CourtDefs } from "@/components/ui/tile/court-ground";
import type { VenuesModel } from "@/lib/venues/model";
import { Homes } from "./homes";

/** The venues portal (T146): the places that were Maccabi's home over the list of them all. */
export function VenuesView({ model }: { model: VenuesModel }) {
  return (
    <PortalView
      model={model}
      // each branch's own court, drawn once and used by every poster
      defs={model.look === "poster" && <CourtDefs sport={model.sport} />}
      groundOf={() => <Court sport={model.sport} />}
    >
      {model.homes.length > 0 && <Homes homes={model.homes} sport={model.sport} />}
    </PortalView>
  );
}
