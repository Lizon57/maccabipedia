import type { ReactNode } from "react";
import { MaybeLink } from "@/components/ui/maybe-link";

type Props = { href: string | null; children: ReactNode; className?: string };

/** A menu entry: `MaybeLink` (a link, or grey "(בקרוב)" text while its page is not built). */
export function MenuLink({ href, children, className }: Props) {
  return (
    <MaybeLink href={href} className={className}>
      {children}
    </MaybeLink>
  );
}
