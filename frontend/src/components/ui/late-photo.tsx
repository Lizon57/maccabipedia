"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { usePageLoaded } from "@/components/ui/hooks/use-page-loaded";
import { usePrinted } from "@/components/ui/hooks/use-printed";

/** How far above and under the screen a photo is asked for: half a screen (T188). */
const NEAR = "50% 0px";

/** A small photo of a long list: asked for only after the page has loaded, and then only near the
 * screen, or when the page is printed. The browser's own lazy loading starts at once, so on a slow
 * phone the list's photos held up the banner by over a second (T114), and looks 1,250px ahead or
 * more, 14 photos in the seasons album (T188). Decorative: the name stands beside it. Its box, the
 * parent, must have a size of its own: it is what nears the screen. */
export function LatePhoto({
  src,
  srcSet,
  sizes,
  className,
  style,
}: {
  src: string;
  srcSet?: string;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const loaded = usePageLoaded();
  const printed = usePrinted();
  const [near, setNear] = useState(false);
  const place = useRef<HTMLElement>(null);

  useEffect(() => {
    const box = place.current?.parentElement;
    if (!loaded || near || !box) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: NEAR },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [loaded, near]);

  const photo = (
    // biome-ignore lint/performance/noImgElement: our own sized files, through `lib/pictures.ts`; D21
    <img
      // `sizes` before `srcSet` before `src`: some browsers ask for the first one they meet
      sizes={sizes}
      srcSet={srcSet}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={className}
      style={style}
    />
  );
  return loaded && (near || printed) ? photo : <noscript ref={place}>{photo}</noscript>;
}
