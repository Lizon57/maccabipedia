"use client";

import { PortalError } from "@/components/ui/portal/portal-error";
import { PLAYERS_FAIL_TITLE } from "@/lib/labels";

export default function PlayersError() {
  return <PortalError title={PLAYERS_FAIL_TITLE} />;
}
