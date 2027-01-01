"use client";

import { type ReactNode, type TouchEvent, useEffect, useRef, useState } from "react";
import { usePageLoaded } from "@/components/ui/hooks/use-page-loaded";
import { reducedMotion } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import type { BannerSlide } from "@/lib/banner-slide";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import { swipeStep } from "@/lib/swipe";
import styles from "./banner.module.css";
import { BandCrumbs, PhotoBand } from "./photo-band";

/** The seconds between two slides, as ms. */
const EVERY_MS = 6000;

type Props = {
  slides: readonly BannerSlide[];
  crumbs: CrumbItem[];
  /** What a screen reader calls the banner (`באנר השירים`). */
  label: string;
  /** A slide's drawing, by its key, beside its words (the game search, T13): the photo behind
   * it is dimmed. Only decoration: the words say what it shows. */
  drawings?: Readonly<Record<string, ReactNode>>;
};

/** The portal's banner: photos of the stands, one at a time, each with its words and a button
 * to a list. Everything is in one grid cell, so the height is the tallest slide's and never
 * jumps; hidden slides are `inert`. It moves every six seconds until the mouse or the keyboard
 * is on it (it waits) or a control is used, or a finger swipes it (it stops for good); with reduced
 * motion it starts stopped. Without scripts the first slide stays, with no controls. */
export function Banner({ slides, crumbs, label, drawings = {} }: Props) {
  const [at, setAt] = useState(0);
  const [moving, setMoving] = useState(true);
  // The mouse and the keyboard focus are told apart: the banner waits while either is on it.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const waiting = hovered || focused;
  // What the screen reader hears after a press; the automatic moves say nothing.
  const [said, setSaid] = useState("");
  // Only the first photo is fetched until the page has loaded; then the one on screen and the next,
  // and a photo once fetched stays.
  const loaded = usePageLoaded();
  const [fetched, setFetched] = useState<readonly number[]>([0]);

  useEffect(() => {
    if (reducedMotion()) setMoving(false);
  }, []);

  const count = slides.length;
  useEffect(() => {
    if (!loaded) return;
    setFetched((before) => [...new Set([...before, at, (at + 1) % count])]);
  }, [loaded, at, count]);

  useEffect(() => {
    if (!moving || waiting || count < 2) return;
    const timer = setInterval(() => setAt((now) => (now + 1) % count), EVERY_MS);
    return () => clearInterval(timer);
  }, [moving, waiting, count]);

  function go(to: number) {
    const next = (to + count) % count;
    setMoving(false);
    setAt(next);
    setSaid(`${slides[next]?.title ?? ""}, ${next + 1} מתוך ${count}`);
  }

  // Where a finger went down; null with no finger, or with two (a pinch is the browser's).
  const touched = useRef<{ x: number; y: number } | null>(null);
  function touchStart(event: TouchEvent) {
    const finger = event.touches.length === 1 ? event.touches[0] : undefined;
    touched.current = finger === undefined ? null : { x: finger.clientX, y: finger.clientY };
  }
  function touchEnd(event: TouchEvent) {
    const from = touched.current;
    const finger = event.changedTouches[0];
    touched.current = null;
    if (from === null || finger === undefined) return;
    const step = swipeStep(finger.clientX - from.x, finger.clientY - from.y);
    if (step !== 0 && count > 1) go(at + step);
  }

  return (
    <section
      className={styles.banner}
      aria-label={label}
      aria-roledescription="קרוסלה"
      onTouchStart={touchStart}
      onTouchEnd={touchEnd}
      onTouchCancel={() => {
        touched.current = null;
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className={styles.stage}>
        {slides.map((slide, index) => {
          const active = index === at;
          const drawing = drawings[slide.key];
          const words = (
            <div className={styles.say}>
              {/* No heading: the page's `<h1>` comes first in the list of headings. */}
              <p className={styles.title}>{slide.title}</p>
              <p className={styles.text}>{slide.text}</p>
              {slide.button !== null && (
                <SiteLink href={slide.href} className={pill("accent")}>
                  {slide.button}
                </SiteLink>
              )}
            </div>
          );
          return (
            // biome-ignore lint/a11y/useSemanticElements: a slide of a carousel is a group of its own (the APG's carousel pattern)
            <div
              key={slide.key}
              className={cx(
                styles.slide,
                active ? styles.active : "",
                drawing !== undefined && styles.drawn,
              )}
              role="group"
              aria-roledescription="שקופית"
              aria-label={`${index + 1} מתוך ${count}`}
              inert={!active}
            >
              <PhotoBand photo={fetched.includes(index) ? slide.photo : null} first={index === 0}>
                {drawing === undefined ? (
                  words
                ) : (
                  <div className={styles.both}>
                    {words}
                    <div className={styles.drawing} aria-hidden="true">
                      {drawing}
                    </div>
                  </div>
                )}
              </PhotoBand>
              {slide.credit !== null && <p className={styles.credit}>{slide.credit}</p>}
            </div>
          );
        })}
        <BandCrumbs items={crumbs} />
        {/* One slide has nothing to turn to. */}
        {count > 1 && (
          <PageColumn className={styles["controls-column"]}>
            <div className={styles.controls}>
              <button
                type="button"
                className={styles.control}
                aria-label="הבאנר הקודם"
                onClick={() => go(at - 1)}
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
              {slides.map((slide, index) => (
                <button
                  key={slide.key}
                  type="button"
                  className={styles.control}
                  aria-label={slide.title}
                  aria-current={index === at ? "true" : undefined}
                  onClick={() => go(index)}
                >
                  <i className={styles.dot} />
                </button>
              ))}
              <button
                type="button"
                className={styles.control}
                aria-label="הבאנר הבא"
                onClick={() => go(at + 1)}
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <button
                type="button"
                className={styles.control}
                aria-label={moving ? "עצירת ההחלפה" : "החלפה אוטומטית"}
                onClick={() => {
                  setMoving((now) => !now);
                  setSaid(moving ? "ההחלפה האוטומטית נעצרה" : "ההחלפה האוטומטית פועלת");
                }}
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  width="18"
                  height="18"
                  viewBox="0 0 18 18"
                  fill="currentColor"
                >
                  <path d={moving ? "M4 2h4v14H4zM10 2h4v14h-4z" : "M4 2l11 7-11 7z"} />
                </svg>
              </button>
            </div>
          </PageColumn>
        )}
      </div>
      <div className="sr-only" aria-live="polite">
        {said}
      </div>
    </section>
  );
}
