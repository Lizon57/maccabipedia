import { type RefObject, useEffect } from "react";

/** Marks `data-fits` on a scroll region while there is nothing to scroll (the table's CSS hides
 * its scroll hint then), and calls `onPlace` after each measure. It never reads the layout
 * itself: a `ResizeObserver` calls back once after `observe()`, when the browser has laid the
 * page out anyway, so hydrating forces no layout. A table inside a skipped `content-visibility`
 * box is called only when it nears the screen: until then it has no `data-fits` (print hides its
 * hint for that). The region's own box changes with the window, the table inside it with its
 * content. */
export function useFits(
  region: RefObject<HTMLElement | null>,
  onPlace?: RefObject<((region: HTMLElement) => void) | undefined>,
) {
  useEffect(() => {
    const element = region.current;
    if (element === null) return;
    const mark = () => {
      element.toggleAttribute("data-fits", element.scrollWidth <= element.clientWidth);
      onPlace?.current?.(element);
    };
    const watch = new ResizeObserver(mark);
    watch.observe(element);
    for (const child of element.children) watch.observe(child);
    return () => watch.disconnect();
  }, [region, onPlace]);
}
