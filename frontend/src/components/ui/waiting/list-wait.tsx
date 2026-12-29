"use client";

import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { type ReactNode, useRef, useSyncExternalStore } from "react";
import { cx } from "@/lib/cx";
import { getServerWait, getWait, markRetry, sameExcept, subscribe } from "@/lib/navigation-wait";
import { FailCard } from "./fail-card";
import styles from "./list-wait.module.css";
import { LogoLoader } from "./logo-loader";
import { SkeletonCards, SkeletonTiles } from "./skeleton";

type Props = {
  children: ReactNode;
  /** The words while the list is filtered, e.g. "מסננים את השירים…". */
  text: string;
  /** What the failure card says when the connection is lost. */
  failure: { title: string; text: string };
  /** Query parameters whose change only shows more of the same list: it keeps its cards. */
  keep?: readonly string[];
  /** The grey shapes over the old list: cards (the usual) or the players' low tiles. */
  shapes?: "cards" | "tiles";
};

/** Wraps the part of a page that a filter changes (T61): the results, or what stands in their
 * place. When only the address's query changes and the wait lasts 250 ms, the list is covered by
 * grey cards and a box with the logo; the filters above it stay usable. With the connection lost,
 * the failure card takes the loader's place. A move that only shows more (`keep`) has no loader and
 * keeps its cards; with the connection lost the card stands under them. A page with no such wrapper
 * shows nothing for a query-only move. */
export function ListWait({ children, text, failure, keep = [], shapes = "cards" }: Props) {
  const wait = useSyncExternalStore(subscribe, getWait, getServerWait);
  const offline = useOffline();
  const router = useRouter();
  const region = useRef<HTMLDivElement>(null);
  const listWait = wait !== null && wait.kind === "list" && wait.shown;
  const keeps = listWait && sameExcept(wait.from, wait.target, keep);
  const waiting = listWait && !keeps;
  const failed = listWait && offline && !wait.retrying;
  const retry = () => {
    if (wait === null) return;
    // the button is about to go: the focus stays in the list
    region.current?.focus({ preventScroll: true });
    markRetry();
    if (wait.type === "push") router.push(wait.address, { scroll: false });
    else router.replace(wait.address, { scroll: false });
  };
  const card = (
    <div className={waiting ? styles.fail : styles["fail-under"]} role="alert">
      <FailCard title={failure.title} text={failure.text} level={2} onRetry={retry} />
    </div>
  );
  return (
    <div
      ref={region}
      tabIndex={-1}
      className={cx(styles.region, waiting ? styles.busy : "")}
      aria-busy={waiting}
    >
      <div className={waiting ? styles.old : undefined} inert={waiting}>
        {children}
      </div>
      {keeps && failed ? card : null}
      {waiting ? (
        <div className={styles.over}>
          {failed ? (
            card
          ) : (
            <>
              {shapes === "tiles" ? <SkeletonTiles /> : <SkeletonCards />}
              <div className={styles.float} role="status">
                <div className={styles.logo}>
                  <LogoLoader />
                </div>
                <p className={styles.text}>{text}</p>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
