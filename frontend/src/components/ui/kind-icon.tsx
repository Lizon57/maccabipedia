import type { ReactNode } from "react";
import type { CompetitionKind } from "@/lib/labels";

// The icons of the games tabs (T31), one per kind of competition. Decoration only: the tab's word
// names the kind, and the colour is the tab's own.
const GLYPHS: Record<CompetitionKind | "all", ReactNode> = {
  // Layers: every kind at once (T42; the ring is "the other kinds").
  all: <path d="M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" />,
  // A house.
  league: <path d="M3 11l9-8 9 8M6 9.5V21h12V9.5M10 21v-6h4v6" />,
  // A cup with its handles.
  cup: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z" />
  ),
  // A globe.
  international: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  // A ring.
  other: <circle cx="12" cy="12" r="9" />,
};

export function KindIcon({ kind }: { kind: CompetitionKind | "all" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPHS[kind]}
    </svg>
  );
}
