import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Every link of the site (T125): `next/link` that never prefetches, and the only file that imports
 * it (`styles/source-rules.test.ts`). Our pages are drawn per request, so a prefetch brings a
 * page's title and shape only, never the page, and a press gains nothing; yet each one costs the
 * servers a whole page build, and one scrolled season page sent 52.
 */
export function SiteLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  return <Link {...props} prefetch={false} />;
}
