"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import { ExternalLink } from "@/components/ui/external-link";
import type { SongVideo } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import styles from "./video-card.module.css";

const SITE_NAME: Record<SongVideo["site"], string> = {
  youtube: "YouTube",
  facebook: "פייסבוק",
  soundcloud: "SoundCloud",
};

/** Our own picture where the video will be: nothing is asked of YouTube before a press. */
function Scene() {
  return (
    <svg
      className={styles.scene}
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <path className={styles.sc1} d="M0 0h320v180H0z" />
      <path className={styles.sc2} d="M-60 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M0 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M60 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M120 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M180 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M240 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M300 180l70-110h22l-70 110z" />
      <path className={styles.sc2} d="M360 180l70-110h22l-70 110z" />
      <path className={styles.sc3} d="M0 128h320v52H0z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}

/** A plain press (no key held, left button) is ours; anything else opens the link as a link does. */
function isPlainPress(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

type Props = {
  video: SongVideo;
  /** The title under the picture. */
  title: string;
  /** The main video of the page: larger. */
  main?: boolean;
  /** Our copy of the video's picture (`stillOf`); null: the drawn one. */
  still?: string | null;
};

/** One performance. YouTube: its still, or our drawn picture, in a link to the video; with scripts a press plays
 * it inside the page (a `youtube-nocookie.com` player, which only then loads) and moves focus to
 * it. Facebook and SoundCloud: a card naming the site, which opens there. */
export function VideoCard({ video, title, main = false, still = null }: Props) {
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  // The server's words say the link opens a new tab; once scripts run a press plays in the page.
  const [scripted, setScripted] = useState(false);
  useEffect(() => setScripted(true), []);

  useEffect(() => {
    if (playing) player.current?.focus();
  }, [playing]);

  // The player is another site's page: its frame can be swapped as it loads, and the focus given
  // at once is then lost. Take it again only if nothing else has it: the reader may have moved on.
  function focusAgain() {
    const active = document.activeElement;
    if (active === null || active === document.body) player.current?.focus({ preventScroll: true });
  }

  const card = cx(styles.card, !main && styles.small);
  if (video.site !== "youtube" || video.youtube_id === null) {
    return (
      <div className={card}>
        <ExternalLink href={video.url} className={styles["site-card"]}>
          <span className={styles["site-name"]}>{SITE_NAME[video.site]}</span>
          <span className={styles["site-action"]}>
            {video.site === "soundcloud" ? "האזנה באתר" : "צפייה באתר"}
          </span>
        </ExternalLink>
        <p className={styles.title}>{title}</p>
      </div>
    );
  }

  if (playing) {
    return (
      <div className={card}>
        <div className={styles.pic}>
          <iframe
            ref={player}
            className={styles.player}
            title={title}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtube_id)}?autoplay=1&rel=0`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            onLoad={focusAgain}
          />
        </div>
        <p className={styles.title}>{title}</p>
      </div>
    );
  }

  return (
    <div className={card}>
      <a
        className={styles.link}
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          if (!isPlainPress(event)) return;
          event.preventDefault();
          setPlaying(true);
        }}
      >
        <span className={styles.pic} aria-hidden="true">
          {still === null ? (
            <Scene />
          ) : (
            // biome-ignore lint/performance/noImgElement: our own small files in public/, through `pictureUrl`; D21
            <img className={styles.still} src={still} alt="" width={320} height={180} />
          )}
          <span className={styles.play}>
            <PlayIcon />
          </span>
          <span className={styles.site}>YouTube</span>
        </span>
        <span className={styles.title}>{title}</span>
        <span className="sr-only">
          {scripted ? " (YouTube, מנגן כאן)" : " (YouTube, נפתח בלשונית חדשה)"}
        </span>
      </a>
    </div>
  );
}
