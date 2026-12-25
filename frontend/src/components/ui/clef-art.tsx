// The treble clef, ours (T49, T50): faint behind the song's words, and on a song card that has no
// picture. Drawn in `currentColor`; the place that uses it sets the colour and the opacity.

export const CLEF_STROKE =
  "M66 126C56 120 58 104 72 103C88 102 95 118 89 130C81 146 55 146 45 130C34 111 47 92 62 77C78 61 84 42 76 26C70 14 58 26 58 46C58 72 72 120 76 160C78 180 58 186 51 173";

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
