import type { ReactElement, ReactNode } from "react";

export type IconProps = { size?: number };

/** The frame of every line icon, the branches' balls (`branch-icons`) included. */
export function Icon({
  size,
  strokeWidth,
  children,
}: {
  size: number;
  strokeWidth: number;
  children: ReactNode;
}): ReactElement {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function CheckIcon({ size = 16 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={3}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

/** Pointing down; CSS turns it up while its list is open. */
export function ChevronIcon({ size = 14 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.4}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  );
}

export function SearchIcon({ size = 22 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.2}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </Icon>
  );
}

export function MenuIcon({ size = 24 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.2}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  );
}

export function CloseIcon({ size = 24 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.2}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  );
}

/** Three rows with their bullets: the list of contents. */
export function ListIcon({ size = 22 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.4}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </Icon>
  );
}

export function ArrowUpIcon({ size = 18 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.4}>
      <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
    </Icon>
  );
}

/** The order's sign: an arrow down beside an arrow up. */
export function SortIcon({ size = 18 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={2.2}>
      <path d="M7 5v14M3.5 15.5L7 19l3.5-3.5M17 19V5M13.5 8.5L17 5l3.5 3.5" />
    </Icon>
  );
}
