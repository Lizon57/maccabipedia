import type { ReactElement, ReactNode } from "react";
import type { Branch } from "@/lib/nav";

export type IconProps = { size?: number };

/** The frame of every line icon, the shell's included. */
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

export function FootballIcon({ size = 17 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.6l4 2.9-1.5 4.6h-5L8 10.5z" />
    </Icon>
  );
}

export function BasketballIcon({ size = 17 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3v18M6.2 5.2c2.6 3.6 2.6 10 0 13.6M17.8 5.2c-2.6 3.6-2.6 10 0 13.6" />
    </Icon>
  );
}

export function VolleyballIcon({ size = 17 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c-1 4 .2 7.4 3.6 9.6M12 12c-3.6 1.4-6 4-6.9 7.4M12 12c3.7.8 6.7 0 8.7-2.6M7.6 4.2c.8 3.3 3.6 6.4 8.6 8" />
    </Icon>
  );
}

export function HandballIcon({ size = 17 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8l3.5 2v4L12 16l-3.5-2v-4zM12 8V3M15.5 10l4.3-2.5M15.5 14l4.3 2.5M12 16v5M8.5 14l-4.3 2.5M8.5 10L4.2 7.5" />
    </Icon>
  );
}

/** The ball of each branch: the menu and the sport chips use the same drawings. */
export const BRANCH_ICON: Readonly<Record<Branch, (props: IconProps) => ReactElement>> = {
  football: FootballIcon,
  basketball: BasketballIcon,
  volleyball: VolleyballIcon,
  handball: HandballIcon,
};
