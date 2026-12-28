"use client";

import { useEffect } from "react";
import { UNAVAILABLE_TITLE, Unavailable } from "@/components/ui/waiting/unavailable";

/** A page that threw while the API was healthy (one endpoint failing): the same page as the
 * proxy's 503, inside the site's shell. It answers 500, and shows nothing until scripts run
 * (accepted, T36). The title is set here because a client component has no metadata. */
export default function ErrorPage() {
  useEffect(() => {
    document.title = `${UNAVAILABLE_TITLE} | מכביפדיה`;
  }, []);
  return <Unavailable />;
}
