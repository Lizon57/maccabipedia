// The song page's hero art, ours (T49): a staff with a treble clef and notes, in place of the
// court. Drawn in `currentColor`; the hero sets the colour and the faint opacity. The clef alone is
// `ui/clef-art`.
import { CLEF_STROKE } from "@/components/ui/clef-art";

/** The staff, the treble clef and six notes, in a 640 by 200 box. */
export function StaffArt() {
  return (
    <svg
      aria-hidden="true"
      focusable={false}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      viewBox="0 0 640 200"
    >
      <path d="M0 60h640M0 80h640M0 100h640M0 120h640M0 140h640M632 60v80M640 60v80M352 60v80" />
      <path strokeWidth={4} d={CLEF_STROKE} />
      <circle cx="54" cy="169" r="5" fill="currentColor" />
      <g fill="currentColor">
        <ellipse cx="160" cy="130" rx="12" ry="8.5" transform="rotate(-20 160 130)" />
        <ellipse cx="220" cy="110" rx="12" ry="8.5" transform="rotate(-20 220 110)" />
        <ellipse cx="290" cy="100" rx="12" ry="8.5" transform="rotate(-20 290 100)" />
        <ellipse cx="410" cy="90" rx="12" ry="8.5" transform="rotate(-20 410 90)" />
        <ellipse cx="470" cy="110" rx="12" ry="8.5" transform="rotate(-20 470 110)" />
      </g>
      <ellipse cx="560" cy="120" rx="12" ry="8.5" transform="rotate(-20 560 120)" />
      <path strokeWidth={3} d="M171 126V66M231 106V46M301 96V36M421 86V26M481 106V46M571 116V56" />
      <path strokeWidth={8} strokeLinecap="butt" d="M171 68L231 48M421 28L481 48" />
    </svg>
  );
}
