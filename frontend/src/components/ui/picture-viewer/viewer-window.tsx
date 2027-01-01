"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useBackCloses } from "@/components/ui/hooks/use-back-closes";
import { ChevronIcon, CloseIcon } from "@/components/ui/icons";
import { isModified } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { sheet } from "@/components/ui/sheet";
import { TileWords } from "@/components/ui/tile/words";
import { cx } from "@/lib/cx";
import type { ViewerList, ViewerPicture } from "@/lib/picture-viewer/types";
import {
  countText,
  GAME_BUTTON,
  NEXT_PICTURE,
  PREVIOUS_PICTURE,
  VIEWER_CLOSE,
  ZOOM_PICTURE,
} from "@/lib/picture-viewer/words";
import { useZoom } from "./use-zoom";
import styles from "./viewer-window.module.css";

export { backLanded } from "@/components/ui/hooks/use-back-closes";

const TITLE = "viewer-title";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** The large files already in, so going back shows one at once. */
const loaded = new Set<string>();

/** The shown picture's large file, then the one beyond it in the direction of going, and no other. */
function useLarge(shown: ViewerPicture, beyond: ViewerPicture | undefined): string {
  const [, setCount] = useState(0);
  const src = shown.large.src;
  const ready = loaded.has(src);
  const next = beyond?.large.src;

  useEffect(() => {
    const ask = ready ? next : src;
    if (ask === undefined || loaded.has(ask)) return;
    const image = new Image();
    image.onload = () => {
      loaded.add(ask);
      setCount((count) => count + 1);
    };
    image.src = ask;
    return () => {
      image.onload = null;
    };
  }, [src, next, ready]);

  return ready || shown.small === null ? src : shown.small;
}

/** The window over the dimmed page (T186): a bar with the picture's name, the picture whole, and
 * under it its game, the count and the way to the game; a sheet at the foot on a phone. A native
 * modal `<dialog>`: the page behind is inert, Escape closes, and the focus returns to `opener`. */
export function ViewerWindow({
  list: { pictures, partial },
  start,
  opener,
  onClosed,
}: {
  list: ViewerList;
  start: number;
  opener: HTMLElement;
  onClosed: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [{ at, step }, setPlace] = useState({ at: start, step: 1 });
  const { release, leave } = useBackCloses(() => dialog.current?.close());

  useEffect(() => {
    const window = dialog.current;
    if (window === null || window.open) return;
    // The browser returns the focus to what had it, and Safari gives a pressed link none.
    opener.focus({ preventScroll: true });
    window.showModal();
  }, [opener]);

  const shown = pictures[at] as ViewerPicture;
  const src = useLarge(shown, pictures[at + step]);
  const count = countText(at, pictures.length, partial);
  const close = () => dialog.current?.close();
  const zoom = useZoom(shown.large.width, go);

  /** The arrows stop at the ends. */
  function go(by: number) {
    const to = at + by;
    if (to < 0 || to >= pictures.length) return;
    // Going on ends the zoom.
    zoom.reset();
    setPlace({ at: to, step: by });
  }

  // In Hebrew the next one is on the left.
  function keys(event: KeyboardEvent) {
    // The browser's own zoom keys stay its own.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (zoom.key(event.key)) return event.preventDefault();
    if (event.key === "ArrowLeft") go(1);
    else if (event.key === "ArrowRight") go(-1);
    else return;
    event.preventDefault();
  }

  // A press on the dimmed page begins and ends there: text selected and let go over it is none.
  const pressedBeside = useRef(false);

  function scrim(event: MouseEvent) {
    if (pressedBeside.current && event.target === dialog.current) close();
  }

  function toGame(event: MouseEvent<HTMLAnchorElement>) {
    if (isModified(event)) return;
    // The link replaces our entry, so Back from the game returns to this page.
    leave();
    close();
  }

  return (
    <dialog
      ref={dialog}
      className={styles.viewer}
      aria-labelledby={TITLE}
      onPointerDown={(event) => {
        pressedBeside.current = event.target === dialog.current;
      }}
      onClick={scrim}
      onKeyDown={keys}
      onClose={() => {
        release();
        onClosed();
      }}
    >
      <div
        className={styles.window}
        data-zoomed={zoom.zoomed || undefined}
        data-grown={zoom.room !== null || undefined}
        style={zoom.room === null ? undefined : vars({ "--room": `${zoom.room}px` })}
      >
        <div className={styles.head}>
          <h2 id={TITLE} className={cx(sheet("title"), styles.title)}>
            {shown.title}
          </h2>
          <button
            type="button"
            className={cx(sheet("close"), styles.close)}
            aria-label={VIEWER_CLOSE}
            onClick={close}
          >
            <CloseIcon />
          </button>
        </div>
        <div className={styles.body}>
          <button
            ref={zoom.stage}
            type="button"
            className={styles.stage}
            aria-label={ZOOM_PICTURE}
            aria-pressed={zoom.zoomed}
            // A pointer's press is read from its own events: this is the keyboard's.
            onClick={(event) => event.detail === 0 && zoom.key("toggle")}
            {...zoom.handlers}
          >
            {/* The picture says nothing the words under it do not. */}
            {/* biome-ignore lint/performance/noImgElement: no next/image (D21) */}
            <img
              key={shown.large.src}
              ref={zoom.picture}
              draggable={false}
              className={styles.picture}
              src={src}
              width={shown.large.width}
              height={shown.large.height}
              // The box is the large file's from the start, whichever file is in.
              style={vars({
                "--own-width": `${shown.large.width}px`,
                "--ratio": shown.large.width / shown.large.height,
              })}
              alt=""
            />
          </button>
          <div className={styles.words} aria-live="polite">
            <p className={styles.heading}>
              <TileWords words={shown.heading} />
            </p>
            <p className={styles.line}>
              <TileWords words={shown.line} />
            </p>
          </div>
          {count !== null && (
            <div className={styles.turns}>
              <button
                type="button"
                className={cx(styles.turn, styles.previous)}
                aria-label={PREVIOUS_PICTURE}
                aria-disabled={at === 0}
                onClick={() => go(-1)}
              >
                <ChevronIcon size={20} />
              </button>
              <p className={styles.count} aria-live="polite">
                {count}
              </p>
              <button
                type="button"
                className={cx(styles.turn, styles.next)}
                aria-label={NEXT_PICTURE}
                aria-disabled={at === pictures.length - 1}
                onClick={() => go(1)}
              >
                <ChevronIcon size={20} />
              </button>
            </div>
          )}
          {shown.href !== null && (
            <SiteLink
              href={shown.href}
              replace
              className={cx(pill("accent"), styles.game)}
              onClick={toGame}
            >
              {GAME_BUTTON}
            </SiteLink>
          )}
        </div>
      </div>
    </dialog>
  );
}
