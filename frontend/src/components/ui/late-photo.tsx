"use client";

import type { CSSProperties } from "react";
import { usePageLoaded } from "@/components/ui/hooks/use-page-loaded";

/** A small photo of a long list under a banner: asked for only after the page has loaded, and then
 * only near the screen. The browser's own lazy loading starts at once and looks far ahead, so on a
 * slow phone the list's photos held up the banner by over a second (T114). Decorative: the name
 * stands beside it. Its box must have a size of its own. */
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
  return loaded ? photo : <noscript>{photo}</noscript>;
}
