"use client";

import { PortalError } from "@/components/ui/portal/portal-error";
import { LIBRARY_FAIL_TITLE } from "@/lib/library/words";

export default function LibraryError() {
  return <PortalError title={LIBRARY_FAIL_TITLE} />;
}
