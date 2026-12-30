import { reducedMotion } from "@/components/ui/links/jump";

const NAME = "note-blink";

/** Three slow beats: well under three flashes a second (WCAG 2.3.1), and long enough for the last one
 * to be seen after a press that scrolls to the list or back (T115). */
const BEATS = 3;
const BEAT_MS = 750;

/** Blinks a note's number in yellow wherever it stands on the page (`data-note`): in the text, in the
 * margin, in the toast's panel and in the list. With reduced motion it is yellow for a while, still.
 * The page's yellow is too weak for the number itself on white, so it is the ground behind it.
 * Returns what to call when more numbers may have come (the panel the press opens, the margin after a
 * scroll): the new ones join, in step with the rest; after the end that shows nothing. */
export function blinkNote(number: string): () => void {
  const on = {
    backgroundColor: "var(--color-bg-accent)",
    boxShadow: "0 0 0 2px var(--color-bg-accent)",
    color: "var(--color-fg-on-accent)",
  };
  const still = reducedMotion();
  const frames = still ? [on, on] : [{ ...on, offset: 0 }, { ...on, offset: 0.55 }, { offset: 1 }];
  const start = document.timeline.currentTime;
  const joined = new WeakSet<Element>();

  function join() {
    for (const box of document.querySelectorAll(`[data-note="${CSS.escape(number)}"]`)) {
      // Beside a note's words the number's box is wider than its digits: only they get the ground.
      const place = box.firstElementChild ?? box;
      if (joined.has(place)) continue;
      joined.add(place);
      // A press again starts again.
      for (const old of place.getAnimations()) if (old.id === NAME) old.cancel();
      const blink = place.animate(frames, {
        id: NAME,
        duration: still ? BEATS * BEAT_MS : BEAT_MS,
        iterations: still ? 1 : BEATS,
      });
      blink.startTime = start;
    }
  }

  join();
  return join;
}
