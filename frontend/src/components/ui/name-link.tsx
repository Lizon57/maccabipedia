import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/site-link";
import styles from "./name-link.module.css";

/**
 * A player's name that leads to his page when it has an address (`playerHref`), and is just its
 * children when not: for a person with no page nothing changes in the markup or the look (never
 * muted, never "(בקרוב)"; not `MaybeLink`).
 */
export function NameLink({ href, children }: { href: string | null; children: ReactNode }) {
  if (href === null) return children;
  return (
    <SiteLink href={href} className={styles.link}>
      {children}
    </SiteLink>
  );
}
