"use client";

import { PortalError } from "@/components/ui/portal/portal-error";
import { VENUES_WORDS } from "@/lib/labels";

export default function VenuesError() {
  return <PortalError title={VENUES_WORDS.fail} />;
}
