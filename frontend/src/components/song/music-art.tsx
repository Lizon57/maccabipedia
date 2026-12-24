// The drawings of the song page, ours (T49): a staff with a treble clef and notes (the hero's
// art, in place of the court), and the clef alone (faint, behind the words). Drawn in
// `currentColor`; the places that use them set the colour and the faint opacity.

const CLEF_STROKE =
  "M66 126C56 120 58 104 72 103C88 102 95 118 89 130C81 146 55 146 45 130C34 111 47 92 62 77C78 61 84 42 76 26C70 14 58 26 58 46C58 72 72 120 76 160C78 180 58 186 51 173";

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

/** The treble clef alone, five staff lines through it. */
export function ClefArt() {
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
      viewBox="30 4 90 190"
    >
      <path d="M30 60h90M30 80h90M30 100h90M30 120h90M30 140h90" strokeWidth={3} />
      <path strokeWidth={6} d={CLEF_STROKE} />
      <circle cx="54" cy="169" r="6" fill="currentColor" />
    </svg>
  );
}
