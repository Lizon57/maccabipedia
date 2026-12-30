import { PortalView } from "@/components/ui/portal/portal-view";
import type { VenuesModel } from "@/lib/venues/model";
import { Homes } from "./homes";

/** The venues portal (T146): the places that were Maccabi's home over the list of them all. */
export function VenuesView({ model }: { model: VenuesModel }) {
  return (
    <PortalView model={model}>
      {model.homes.length > 0 && <Homes homes={model.homes} sport={model.sport} />}
    </PortalView>
  );
}
