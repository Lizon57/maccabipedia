"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { SiteLink } from "@/components/ui/site-link";

const WAIT_MS = 4000;

/** Moves the focus to the card as soon as it is drawn: the page answers a moment after the press. */
function focusWhenDrawn(id: string) {
  const find = () => document.getElementById(id);
  const found = find();
  if (found !== null) {
    found.focus();
    return;
  }
  const watch = new MutationObserver(() => {
    const card = find();
    if (card === null) return;
    watch.disconnect();
    card.focus();
  });
  watch.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => watch.disconnect(), WAIT_MS);
}

/** "עוד שירים" and its like: a link to the same results with more shown. Pressed, it keeps the reader where he
 * is and, since the button goes away on the last press, moves the focus to the first new one
 * (`focusId`). Without scripts it is the plain link. */
export function MoreLink({
  href,
  focusId,
  className,
  children,
}: {
  href: string;
  focusId: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  function press(event: MouseEvent<HTMLAnchorElement>) {
    // A new tab, a download or a modified click is the browser's.
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    router.push(href, { scroll: false });
    focusWhenDrawn(focusId);
  }
  return (
    <SiteLink href={href} scroll={false} className={className} onClick={press}>
      {children}
    </SiteLink>
  );
}
