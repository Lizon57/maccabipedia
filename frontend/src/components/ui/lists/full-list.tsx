"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { RETRY } from "@/lib/labels";
import styles from "./full-list.module.css";

export type FullList<Full> = {
  open: boolean;
  /** The whole list once it came. */
  full: Full | null;
  /** The whole list is needed and not here: the status says where it is. */
  waiting: boolean;
  load: "idle" | "loading" | "failed";
  /** "הצג הכל": one way (`useShowAll`). */
  onOpen: () => void;
  retry: () => void;
  /** The `scrollKey` of the box that scrolls the whole list. */
  boxKey: string;
};

/** A list the page sent only the first rows of ("הצג הכל", T97): the rest is asked for on the first
 * opening, one request at a time; a failure keeps the rows there are. Open or not, and the full
 * list, are kept for the visit (Back). `address` null: the page has everyone. `read` is a function
 * of the module, not of the render. `wanted`: something besides opening that needs the whole list
 * (a filter on it, as a key); each new value asks if the list is not here. */
export function useFullList<Full>(
  id: string,
  address: string | null,
  read: (address: string) => Promise<Full>,
  wanted: string | null = null,
): FullList<Full> {
  const [open, setOpen] = useVisitState<boolean>(`full-list|open|${id}`, false);
  const [full, setFull] = useVisitState<Full | null>(`full-list|full|${id}`, null);
  const [load, setLoad] = useState<"idle" | "loading" | "failed">("idle");
  const asking = useRef(false);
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per value, never after a failure
  useEffect(() => {
    if (wanted !== null && full === null) void ask();
  }, [wanted]);

  return {
    open,
    full,
    waiting: address !== null && (open || wanted !== null) && full === null,
    load,
    boxKey,
    onOpen: () => setOpen(true),
    retry: () => void ask(),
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
  return (
    <span role="status" className={styles.status}>
      {list.waiting && list.load === "loading" && loading}
      {list.waiting && list.load === "failed" && (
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
