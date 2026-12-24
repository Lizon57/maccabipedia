import { shapeDraw } from "@/lib/song/model";

const LEFT = 10;
const STRING_GAP = 9;
const TOP = 16;
const FRET_GAP = 11;

/** One chord's fingering, drawn: six strings (low E at the left), four frets, a dot for each
 * pressed string, a ring for an open one and a cross for a muted one. A shape that starts above
 * the first fret shows its fret number, and has no thick nut. */
export function ChordShape({ name, frets }: { name: string; frets: string }) {
  const draw = shapeDraw(frets);
  if (draw === null) return null;
  const x = (string: number) => LEFT + string * STRING_GAP;
  const width = x(5);
  return (
    <svg
      viewBox="0 0 65 66"
      width="65"
      height="66"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      role="img"
      aria-label={`אצבוע ${name}`}
    >
      {[0, 1, 2, 3, 4, 5].map((string) => (
        <path key={string} d={`M${x(string)} ${TOP}v${FRET_GAP * 4}`} />
      ))}
      <path d={`M${LEFT} ${TOP}h${width - LEFT + 0}`} strokeWidth={draw.base === 1 ? 3 : 1.2} />
      {[1, 2, 3, 4].map((fret) => (
        <path key={fret} d={`M${LEFT} ${TOP + fret * FRET_GAP}h${width - LEFT}`} />
      ))}
      {draw.base > 1 && (
        <text x="62" y={TOP + FRET_GAP * 0.8} fontSize="9" fill="currentColor" stroke="none">
          {draw.base}
        </text>
      )}
      {draw.strings.map((fret, string) => {
        const key = `${string}-${fret}`;
        if (fret === "x") {
          const cx = x(string);
          return <path key={key} d={`M${cx - 2.5} 6l5 5m0-5l-5 5`} />;
        }
        if (fret === 0) return <circle key={key} cx={x(string)} cy="8.5" r="2.6" />;
        const cy = TOP + (fret - draw.base) * FRET_GAP + FRET_GAP / 2;
        return <circle key={key} cx={x(string)} cy={cy} r="3.8" fill="currentColor" />;
      })}
    </svg>
  );
}
