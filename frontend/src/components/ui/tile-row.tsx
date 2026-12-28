"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { SideScroll } from "./table/side-scroll";
import styles from "./tile-row.module.css";

/** Less than this from an end counts as at it (px). */
const AT_END = 4;

/** Where the row stands: `null` until it has been measured (and without scripts), `fits` when
 * everything is in view, else which end it is at. */
type Place = null | "fits" | "start" | "middle" | "end";

type Shared = {
  place: Place;
  measure: (region: HTMLElement) => void;
  move: (way: 1 | -1) => void;
};

const Row = createContext<Shared | null>(null);

function useRow(): Shared {
  const shared = useContext(Row);
  if (shared === null) throw new Error("TileRow and TileRowArrows go inside a TileRowScope");
  return shared;
}

/** Holds what the row and its arrows share. Wrap the titled section that has both: the row sits in
 * its body and the arrows in its title bar, so nothing lies over the tiles. */
export function TileRowScope({ children }: { children: ReactNode }) {
  const region = useRef<HTMLElement | null>(null);
  const [place, setPlace] = useState<Place>(null);

  const measure = useCallback((element: HTMLElement) => {
    region.current = element;
    // Right to left: `scrollLeft` goes below zero.
    const at = Math.abs(element.scrollLeft);
    const max = element.scrollWidth - element.clientWidth;
    if (max <= AT_END) setPlace("fits");
    else if (at < AT_END) setPlace("start");
    else if (at > max - AT_END) setPlace("end");
    else setPlace("middle");
  }, []);

  /** Move by the whole tiles in view, from the tile at the start; the browser snaps the rest. */
  const move = useCallback((way: 1 | -1) => {
    const element = region.current;
    const list = element?.firstElementChild;
    const first = list?.firstElementChild;
    if (!element || !(list instanceof HTMLElement) || !(first instanceof HTMLElement)) return;
    const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
    // The tiles are fractions of a pixel wide: a rounded step would snap a tile short.
    const step = first.getBoundingClientRect().width + gap;
    const seen = Math.max(1, Math.floor((element.clientWidth + gap + 1) / step));
    const from = Math.round(Math.abs(element.scrollLeft) / step);
    element.scrollTo({ left: -(from + way * seen) * step });
  }, []);

  const value = useMemo(() => ({ place, measure, move }), [place, measure, move]);
  return <Row.Provider value={value}>{children}</Row.Provider>;
}

function Chevron({ d }: { d: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/** The two arrows, for a section's title bar (`SectionCard`'s `action`). From 48rem their room is
 * kept from the first paint, so drawing them moves nothing; they are drawn after the row is
 * measured, and only when it overflows. At an end the arrow stays, dimmed, so focus is kept. */
export function TileRowArrows({ label }: { label: string }) {
  const { place, move } = useRow();
  const drawn = place !== null && place !== "fits";
  return (
    <span className={styles.arrows}>
      {drawn && (
        <>
          <button
            type="button"
            className={styles.arrow}
            aria-label={`הקודמים: ${label}`}
            aria-disabled={place === "start"}
            onClick={() => place !== "start" && move(-1)}
          >
            <Chevron d="M9 5l7 7-7 7" />
          </button>
          <button
            type="button"
            className={styles.arrow}
            aria-label={`הבאים: ${label}`}
            aria-disabled={place === "end"}
            onClick={() => place !== "end" && move(1)}
          >
            <Chevron d="M15 5l-7 7 7 7" />
          </button>
        </>
      )}
    </span>
  );
}

/** A row of tiles that scrolls sideways (T50). The children are the `<li>` tiles; the block draws
 * the `<ul>`. Tiles in view follow the row's own width: 1.6, 2.6, 3.4 or 5, so part of the next
 * tile or the arrows always show. Under 48rem there are no arrows: a finger swipes, a mouse has
 * the thin scrollbar. The page may set `--tile-row-bleed`: how far the row runs into the gutter. */
export function TileRow({ label, children }: { label: string; children: ReactNode }) {
  const { measure } = useRow();
  return (
    <div className={styles.row}>
      <SideScroll className={styles.scroll} label={label} onPlace={measure}>
        <ul className={styles.list}>{children}</ul>
      </SideScroll>
    </div>
  );
}
