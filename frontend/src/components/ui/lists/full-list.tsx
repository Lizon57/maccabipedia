"use client";

import { useRouter } from "next/navigation";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { keepVisit, useVisitState } from "@/components/ui/hooks/use-visit-state";
import { scrollVisitKey } from "@/components/ui/table/scroll-region";
import { RETRY } from "@/lib/labels";
import styles from "./full-list.module.css";

export type FullList<Full> = {
  open: boolean;
  /** The whole list once it came. */
  full: Full | null;
  load: "idle" | "loading" | "failed";
  /** The "הצג הכל" button: it takes the focus when the retry button goes away. */
  toggle: RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  retry: () => void;
  /** The `scrollKey` of the box that scrolls the whole list. */
  boxKey: string;
};

/** A list the page sent only the first rows of ("הצג הכל", T97): the rest is asked for on the first
 * opening, one request at a time; a failure keeps the rows there are. Open or not, and the full
 * list, are kept for the visit (Back). `address` null: the page has everyone. `read` is a function
 * of the module, not of the render. */
export function useFullList<Full>(
  id: string,
  address: string | null,
  read: (address: string) => Promise<Full>,
): FullList<Full> {
  const { bfcacheId } = useRouter();
  const [open, setOpen] = useVisitState<boolean>(`full-list|open|${id}`, false);
  const [full, setFull] = useVisitState<Full | null>(`full-list|full|${id}`, null);
  const [load, setLoad] = useState<"idle" | "loading" | "failed">("idle");
  const asking = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const boxKey = `full-list|box|${id}`;

  const ask = useCallback(async () => {
    if (address === null || asking.current) return;
    asking.current = true;
    setLoad("loading");
    try {
      setFull(await read(address));
      setLoad("idle");
    } catch {
      setLoad("failed"); // no network, too slow, or the API's error: it logs its own
    } finally {
      asking.current = false;
    }
  }, [address, read, setFull]);

  // On the press that opens the list, and on a page drawn with it open and no list kept.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per opening, never after a failure
  useEffect(() => {
    if (open && full === null) void ask();
  }, [open]);

  return {
    open,
    full,
    load,
    toggle,
    boxKey,
    onToggle() {
      if (open) keepVisit(bfcacheId, scrollVisitKey(boxKey), null); // the next opening starts at the top
      setOpen(!open);
    },
    retry() {
      toggle.current?.focus(); // the retry button goes away
      void ask();
    },
  };
}

/** What a screen reader hears while the list comes, and the retry button after a failure. Always in
 * the page of a list that has more to ask for, so what appears in it is heard. */
export function FullListStatus({
  list,
  loading,
  failed,
}: {
  list: FullList<unknown>;
  /** What the foot says while the list comes, and when it did not. */
  loading: string;
  failed: string;
}) {
  const waiting = list.open && list.full === null;
  return (
    <span role="status" className={styles.status}>
      {waiting && list.load === "loading" && loading}
      {waiting && list.load === "failed" && (
        <>
          {failed}
          <button type="button" className={styles.retry} onClick={list.retry}>
            {RETRY}
          </button>
        </>
      )}
    </span>
  );
}
