import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import styles from "./name-link.module.css";

/**
 * A player's name that leads to his page when it has an address (`playerHref`), and is just its
 * children when not: for a person with no page nothing changes in the markup or the look (never
 * muted, never "(בקרוב)"; not `MaybeLink`). `cover`: the link takes presses on the whole of its
 * nearest positioned ancestor (a card, a table cell); what must stay pressable over it is positioned
 * and comes after it, as a footnote's number is.
 */
export function NameLink({
  href,
  cover = false,
  children,
}: {
  href: string | null;
  cover?: boolean;
  children: ReactNode;
}) {
  if (href === null) return children;
  return (
    <SiteLink href={href} className={cx(styles.link, cover && styles.cover)}>
      {children}
    </SiteLink>
  );
}
