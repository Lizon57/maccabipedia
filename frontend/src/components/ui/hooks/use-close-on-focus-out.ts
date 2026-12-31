"use client";

import { type RefObject, useEffect } from "react";

/** Tab past the end of an open popover would walk the page it hides: the popover closes when the
 * focus lands outside it. Its button is no way out: the browser gives it the focus back when the
 * reader returns to the window. */
export function useCloseOnFocusOut(
  popover: RefObject<HTMLElement | null>,
  opener: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const onFocus = ({ target }: FocusEvent) => {
      const box = popover.current;
      if (target === opener.current || !(target instanceof Node)) return;
      if (box?.matches(":popover-open") && !box.contains(target)) box.hidePopover();
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [popover, opener]);
}
