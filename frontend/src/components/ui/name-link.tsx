import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./name-link.module.css";

/**
 * A player's name that leads to his page when it has an address (`playerHref`), and is just its
 * children when not: for a person with no page nothing changes in the markup or the look (never
 * muted, never "(בקרוב)"; not `MaybeLink`).
 */
export function NameLink({
  href,
  prefetch,
  children,
}: {
  href: string | null;
  /** False in a long list: Next asks for the page of every link that comes into view. */
  prefetch?: false;
  children: ReactNode;
}) {
  if (href === null) return children;
  return (
    <Link href={href} prefetch={prefetch} className={styles.link}>
      {children}
    </Link>
  );
}
