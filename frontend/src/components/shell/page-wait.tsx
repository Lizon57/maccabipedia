"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOffline } from "next/offline";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { FailCard } from "@/components/ui/waiting/fail-card";
import { LogoLoader } from "@/components/ui/waiting/logo-loader";
import { PageSkeleton } from "@/components/ui/waiting/skeleton";
import { UNAVAILABLE_TEXT, UNAVAILABLE_TITLE } from "@/components/ui/waiting/unavailable";
import { cx } from "@/lib/cx";
import {
  clearWait,
  endWait,
  getServerWait,
  getWait,
  markRetry,
  subscribe,
} from "@/lib/navigation-wait";
import styles from "./page-wait.module.css";

/** Ends the wait when the page on screen changes, and when the browser brings a page back from its
 * cache (`pageshow`), which starts no move of ours. Reads the query, so it stands in its own
 * `Suspense`. */
function WaitEnd() {
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    endWait(path + (search ? `?${search}` : ""));
  }, [path, search]);
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearWait();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  return null;
}

/** The lower edge of what shows of the header: its box, less the part the slim header cuts away. */
function visibleBottom(header: Element): number {
  const cutText = /inset\(([^)]*)\)/.exec(getComputedStyle(header).clipPath)?.[1];
  const sides = (cutText ?? "0").trim().split(/\s+/).map(Number.parseFloat);
  // inset(top right bottom left), in the shorthand of CSS: the bottom is the third, else the first
  const cut = sides.length >= 3 ? sides[2] : sides[0];
  return header.getBoundingClientRect().bottom - Math.max(0, cut ?? 0);
}

/** The loader of a move to another page (T61): grey shapes of the coming page and the logo filling
 * over them, covering the page below the header once the wait has lasted 250 ms. It covers and does
 * not remove: the old page keeps its height, so Back finds the reader's place. With the connection
 * lost, the same layer is the failure card, which can try again. */
export function PageWait() {
  const wait = useSyncExternalStore(subscribe, getWait, getServerWait);
  const offline = useOffline();
  const router = useRouter();
  const layer = useRef<HTMLDivElement>(null);
  const focusInside = useRef(false);
  const [top, setTop] = useState(0);
  const visible = wait !== null && wait.kind === "page" && wait.shown;

  // Starts where the header ends. The header is cut at the bottom when it is slim (and moves while
  // it changes), so it is measured again whenever it changes.
  useLayoutEffect(() => {
    if (!visible) return;
    const header = document.querySelector("header");
    const measure = () => setTop(header === null ? 0 : Math.round(visibleBottom(header)));
    measure();
    header?.addEventListener("transitionend", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      header?.removeEventListener("transitionend", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [visible]);

  // The page below is out of reach while the layer covers it; at the end, focus that was in the
  // layer goes to the page.
  useEffect(() => {
    if (!visible) return;
    const main = document.getElementById("main-content");
    main?.setAttribute("inert", "");
    const own = layer.current;
    const into = () => {
      focusInside.current = true;
    };
    // a removed button also sends focusout, with no target: only a move to another element counts
    const out = (event: FocusEvent) => {
      if (event.relatedTarget !== null) focusInside.current = false;
    };
    own?.addEventListener("focusin", into);
    own?.addEventListener("focusout", out);
    return () => {
      own?.removeEventListener("focusin", into);
      own?.removeEventListener("focusout", out);
      main?.removeAttribute("inert");
      if (focusInside.current) {
        focusInside.current = false;
        main?.focus({ preventScroll: true });
      }
    };
  }, [visible]);

  const failed = visible && offline && !wait.retrying;
  const retry = () => {
    if (wait === null) return;
    // the button is about to go: the focus stays in the layer
    layer.current?.focus({ preventScroll: true });
    markRetry();
    if (wait.type === "push") router.push(wait.address);
    else router.replace(wait.address);
  };
  return (
    <>
      {/* always here, in this place: a new one would end the wait it has just started */}
      <Suspense fallback={null}>
        <WaitEnd />
      </Suspense>
      {visible ? (
        <div
          ref={layer}
          tabIndex={-1}
          className={cx(styles.layer, failed ? styles.scrolls : "")}
          style={{ insetBlockStart: top }}
        >
          {failed ? (
            <div className={styles.fail} role="alert">
              <FailCard title={UNAVAILABLE_TITLE} text={UNAVAILABLE_TEXT} onRetry={retry} />
            </div>
          ) : (
            <PageSkeleton>
              <div className={styles.words} role="status">
                <div className={styles.logo}>
                  <LogoLoader />
                </div>
                <p className={styles.text}>טוענים את העמוד…</p>
              </div>
            </PageSkeleton>
          )}
        </div>
      ) : null}
    </>
  );
}
