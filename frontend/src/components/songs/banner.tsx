"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { PageColumn } from "@/components/ui/page-column";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import styles from "./banner.module.css";

/** The seconds between two slides, as ms. */
const EVERY_MS = 6000;

export type SlideView = {
  key: string;
  title: string;
  text: string;
  button: string;
  /** Where the button goes: an address, made by `paths`. */
  href: string;
  photo: { src: string; srcSet: string; focus: string };
  credit: string | null;
};

type Props = { slides: readonly SlideView[]; crumbs: CrumbItem[] };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The portal's banner: photos of the stands, one at a time, each with its words and a button
 * to a list. Everything is in one grid cell, so the height is the tallest slide's and never
 * jumps; hidden slides are `inert`. It moves every six seconds until the mouse or the keyboard
 * is on it (it waits) or a control is used (it stops for good); with reduced motion it starts
 * stopped. Without scripts the first slide stays, with no controls. */
export function Banner({ slides, crumbs }: Props) {
  const [at, setAt] = useState(0);
  const [moving, setMoving] = useState(true);
  // The mouse and the keyboard focus are told apart: the banner waits while either is on it.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const waiting = hovered || focused;
  // What the screen reader hears after a press; the automatic moves say nothing.
  const [said, setSaid] = useState("");
  // The other photos are fetched only once the page has loaded.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (reducedMotion()) setMoving(false);
    if (document.readyState === "complete") {
      setLoaded(true);
      return;
    }
    const done = () => setLoaded(true);
    window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);

  useEffect(() => {
    if (!moving || waiting) return;
    const timer = setInterval(() => setAt((now) => (now + 1) % slides.length), EVERY_MS);
    return () => clearInterval(timer);
  }, [moving, waiting, slides.length]);

  const count = slides.length;
  function go(to: number) {
    const next = (to + count) % count;
    setMoving(false);
    setAt(next);
    setSaid(`${slides[next]?.title ?? ""}, ${next + 1} מתוך ${count}`);
  }

  return (
    <section
      className={styles.banner}
      aria-label="באנר השירים"
      aria-roledescription="קרוסלה"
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
          return (
            // biome-ignore lint/a11y/useSemanticElements: a slide of a carousel is a group of its own (the APG's carousel pattern)
            <div
              key={slide.key}
              className={cx(styles.slide, active ? styles.active : "")}
              role="group"
              aria-roledescription="שקופית"
              aria-label={`${index + 1} מתוך ${count}`}
              inert={!active}
            >
              {(index === 0 || loaded) && (
                // biome-ignore lint/performance/noImgElement: our own files in public/, through `pictureUrl`; D21
                <img
                  className={styles.photo}
                  src={slide.photo.src}
                  srcSet={slide.photo.srcSet}
                  sizes="100vw"
                  alt=""
                  decoding="async"
                  fetchPriority={index === 0 ? "high" : "low"}
                  style={{ objectPosition: slide.photo.focus }}
                />
              )}
              <div className={styles.shade} aria-hidden="true" />
              <PageColumn className={styles.column}>
                <div className={styles.say}>
                  <h2 className={styles.title}>{slide.title}</h2>
                  <p className={styles.text}>{slide.text}</p>
                  <Link href={slide.href} className={styles.button}>
                    {slide.button}
                  </Link>
                </div>
              </PageColumn>
              {slide.credit !== null && <p className={styles.credit}>{slide.credit}</p>}
            </div>
          );
        })}
        <div className={styles.crumbs}>
          <PageColumn>
            <Breadcrumb items={crumbs} />
          </PageColumn>
        </div>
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
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </section>
  );
}
