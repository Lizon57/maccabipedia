import { Icon, type IconProps } from "@/components/ui/branch-icons";

export function CheckIcon({ size = 16 }: IconProps) {
  return (
    <Icon size={size} strokeWidth={3}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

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
