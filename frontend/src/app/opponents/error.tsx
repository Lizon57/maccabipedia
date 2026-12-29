"use client";

import { PortalError } from "@/components/ui/portal-error";
import { OPPONENTS_WORDS } from "@/lib/labels";

export default function OpponentsError() {
  return <PortalError title={OPPONENTS_WORDS.fail} />;
}
