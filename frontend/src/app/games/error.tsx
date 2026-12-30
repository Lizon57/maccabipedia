"use client";

import { PortalError } from "@/components/ui/portal/portal-error";
import { FAIL_TITLE } from "@/lib/games-search/words";

export default function GamesSearchError() {
  return <PortalError title={FAIL_TITLE} />;
}
