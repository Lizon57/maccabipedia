"use client";

import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { isModifiedClick, scrollToList } from "@/components/ui/links/jump";

/** How long after the last typed letter the address follows the text (ms). */
const TYPING_MS = 250;

type Options<F extends { q: string }> = {
  /** The filters of the address on screen. */
  filters: F;
  /** Their address. */
  hrefOf: (filters: F) => string;
  /** The filters after a change on top of the last request (the results shown from the start). */
  changed: (last: F, change: Partial<F>) => F;
  /** The box's other controls follow the address: Back, or a link on the page. */
  onArrive: (filters: F) => void;
  /** The id of the results, which a search brings into view. */
  resultsId: string;
  /** What the box asked for is on screen. */
  onLand?: () => void;
};

/** The behaviour of a search box over a list that is filtered through the address (the songs',
 * the players'): typing replaces the address after a moment and does not scroll, Enter and a
 * chosen list or chip take a step in the history, and Back puts the box back. */
export function useAddressFilters<F extends { q: string }>({
  filters,
  hrefOf,
  changed,
  onArrive,
  resultsId,
  onLand,
}: Options<F>) {
  const router = useRouter();

  // What the box last asked for. The address answers late, so every new request is built from
  // this, never from the address on screen: two quick actions both count.
  const requested = useRef<F>(filters);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toResults = useRef(false);
  const asked = useRef(false);
  // True while a request of the box is on its way: the box is left alone until it has landed.
  const [running, start] = useTransition();
  const [text, setText] = useState(filters.q);

  const arrived = hrefOf(filters);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the address as a string is the trigger; `filters` is read as it stands
  useEffect(() => {
    if (running) return;
    if (toResults.current) {
      toResults.current = false;
      scrollToList(resultsId);
    }
    if (asked.current) {
      asked.current = false;
      onLand?.();
    }
    // Text still being typed, or our own answer: nothing to follow.
    if (timer.current !== null || arrived === hrefOf(requested.current)) return;
    // Back, or a link on the page: the box shows the address.
    requested.current = filters;
    setText(filters.q);
    onArrive(filters);
  }, [arrived, running]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  // Back to an address that ends in `#` is taken by Chrome to that place, not to where the reader
  // was: the entry he leaves by a link lets go of it. An address he copies keeps it.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const { hash, pathname, search } = window.location;
      if (hash === "" || isModifiedClick(event)) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.pathname === pathname) return;
      window.history.replaceState(window.history.state, "", pathname + search);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  /** One request from the box, on top of the last one: true when it changed the address. */
  function ask(change: Partial<F>, how: "push" | "replace", scroll: boolean): boolean {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const next = changed(requested.current, change);
    const href = hrefOf(next);
    if (href === hrefOf(requested.current)) return false;
    requested.current = next;
    asked.current = true;
    start(() => {
      if (how === "push") router.push(href, { scroll });
      else router.replace(href, { scroll });
    });
    return true;
  }

  const typedQ = (q: string) => ({ q }) as Partial<F>;

  function type(event: ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value;
    setText(typed);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => ask(typedQ(typed.trim()), "replace", false), TYPING_MS);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const moved = ask(typedQ(text.trim()), "push", true);
    // Enter always brings the results into view: at once if nothing is on its way, else on landing.
    if (moved || running) toResults.current = true;
    else scrollToList(resultsId);
  }

  /** A list or a chip: the typed text goes along (unless the change has its own), the typing timer
   * is dropped. */
  function choose(change: Partial<F>) {
    if (change.q !== undefined) setText(change.q);
    ask({ ...typedQ(text.trim()), ...change }, "push", false);
  }

  return { requested, text, type, search, choose };
}
