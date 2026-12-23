import type { ReactElement, ReactNode } from "react";

function Icon({ size, children }: { size: number; children: ReactNode }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Three rows with their bullets: the list of contents. */
export function ListIcon({ size = 22 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </Icon>
  );
}

/** Pointing down; CSS turns it up while its list is open. */
export function ChevronIcon({ size = 20 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  );
}

export function ArrowUpIcon({ size = 18 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
    </Icon>
  );
}
