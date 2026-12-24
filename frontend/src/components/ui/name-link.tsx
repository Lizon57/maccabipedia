import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./name-link.module.css";

/**
 * A player's name that leads to his page when it has an address (`playerHref`), and is just its
 * children when not: while the page is off, or for a person with no page, nothing changes in the
 * markup or the look (never muted, never "(בקרוב)"; not `MaybeLink`).
 */
export function NameLink({ href, children }: { href: string | null; children: ReactNode }) {
  if (href === null) return children;
  return (
    <Link href={href} className={styles.link}>
      {children}
    </Link>
  );
}
