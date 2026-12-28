"use client";

import { PageColumn } from "@/components/ui/page-column";
import type { PageLink } from "@/lib/nav";
import { FailCard } from "./fail-card";
import styles from "./unavailable.module.css";

export const NOT_FOUND_TITLE = "העמוד לא נמצא";
export const NOT_FOUND_TEXT = "אולי הכתובת השתנתה או שיש בה טעות. אפשר להמשיך מכאן:";

/** The 404's card: the shared failure card with ways on. A client block although it does nothing
 * in the browser: Next sends the not-found page's tree with every page, and a server-drawn card
 * would put the logo's paths in each. It is drawn on the server all the same, so it needs no
 * script. */
export function NotFoundCard({ links }: { links: PageLink[][] }) {
  return (
    <PageColumn clearDisc className={styles.wrap}>
      <FailCard title={NOT_FOUND_TITLE} text={NOT_FOUND_TEXT} links={links} />
    </PageColumn>
  );
}
