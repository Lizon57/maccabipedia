import type { ReactNode } from "react";
import { Icon } from "@/components/ui/branch-icons";
import type { BoardIcon } from "@/lib/home/board";

const DRAWING: Readonly<Record<BoardIcon, ReactNode>> = {
  season: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  game: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M12 6v12M7.5 10v4M16.5 10v4" />
    </>
  ),
  player: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" />
    </>
  ),
  opponent: <path d="M6 21V4M6 4h12l-3 4 3 4H6" />,
  song: (
    <>
      <circle cx="7" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
      <path d="M10 18V6l10-2v12" />
    </>
  ),
  titles: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.2 4.5 3.8 4.8M16 5h3.5c0 3-1.2 4.5-3.8 4.8M12 13v7M8.5 20h7" />
  ),
  venue: <path d="M3 11c0-3 4-5 9-5s9 2 9 5v6H3zM3 11c0 2 4 3.5 9 3.5s9-1.5 9-3.5" />,
};

/** The drawing of a line of the board: decorative, its name is beside it. */
export function BoardKindIcon({ icon }: { icon: BoardIcon }) {
  return (
    <Icon size={22} strokeWidth={1.9}>
      {DRAWING[icon]}
    </Icon>
  );
}
