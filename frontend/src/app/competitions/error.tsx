"use client";

import { PortalError } from "@/components/ui/portal/portal-error";
import { COMPETITIONS_TITLE } from "@/lib/competitions/words";

export default function CompetitionsError() {
  return <PortalError title={COMPETITIONS_TITLE} />;
}
