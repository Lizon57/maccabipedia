"use client";

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { TeamSide } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import type { EventCard } from "@/lib/game/timeline-layout";
import { type Box, placeCard } from "@/lib/game/timeline-place";
import { TimelineCard } from "./timeline-card";
import styles from "./timeline-event.module.css";

/** One event of the timeline (a goal's label, or a mark): a button that opens its card. A pointer
 * opens it by passing over, a tap or a key by pressing; a second press, a press elsewhere, Escape or
 * leaving by Tab closes it (Escape puts a hovered card away too, until the pointer comes back). The
 * card opens around its event, and is moved sideways, or opened on the other side of it, so it is
 * whole inside the visible part of the strip (`placeCard`). */
export function TimelineEvent({
  className,
  buttonClassName,
  style,
  spoken,
  card,
  side,
  stem,
  children,
}: {
  className: string;
  buttonClassName: string | undefined;
  style: CSSProperties;
  /** The button's name: the whole event in words. */
  spoken: string;
  card: EventCard;
  side: TeamSide;
  /** What stands beside the button: a goal's stem and ball. */
  stem?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [hushed, setHushed] = useState(false);
  const spot = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open && !hovered) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !spot.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setHushed(true);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, hovered]);

  /** Moves the card so it is whole in the strip. A closed card has no box, so it is shown for
   * the measuring (nothing is painted in between); that also covers the hover, where the CSS
   * shows it only after this runs. */
  const keepInView = useCallback(() => {
    const element = spot.current?.querySelector<HTMLElement>("[data-event-card]");
    const region = spot.current?.closest("section");
    const strip = region?.getBoundingClientRect();
    if (!element || !region || !strip || !spot.current) return;
    element.style.setProperty("--shift-x", "0px");
    element.style.setProperty("--shift-y", "0px");
    element.style.display = "flex";
    const card = element.getBoundingClientRect();
    element.style.removeProperty("display");
    const event = spot.current.getBoundingClientRect();
    // The view is the strip, cut by the page's width: the card can hang out of neither.
    const view: Box = {
      left: Math.max(strip.left, 0),
      right: Math.min(strip.right, document.documentElement.clientWidth),
      top: strip.top,
      // Its own horizontal scrollbar is not room for a card.
      bottom: strip.top + region.clientHeight,
    };
    const { x, y } = placeCard({ card, event, view, side });
    element.style.setProperty("--shift-x", `${x}px`);
    element.style.setProperty("--shift-y", `${y}px`);
  }, [side]);

  // A press shows the card (`data-open`); measure once it is laid out.
  useLayoutEffect(() => {
    if (open) keepInView();
  }, [open, keepInView]);

  return (
    <span
      ref={spot}
      className={cx(className, styles.event)}
      style={style}
      data-open={open ? "" : undefined}
      data-hushed={hushed ? "" : undefined}
      onPointerEnter={() => {
        setHushed(false);
        setHovered(true);
        keepInView();
      }}
      onPointerLeave={() => {
        setHovered(false);
        setHushed(false);
      }}
    >
      <button
        type="button"
        className={cx(styles.button, buttonClassName)}
        aria-label={spoken}
        onClick={() => setOpen(!open)}
        onBlur={() => setOpen(false)}
      >
        {children}
      </button>
      {stem}
      <TimelineCard card={card} side={side} />
    </span>
  );
}
