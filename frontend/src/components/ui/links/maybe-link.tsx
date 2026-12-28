import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import styles from "./maybe-link.module.css";

type Props = { href: string | null; children: ReactNode; className?: string };

/**
 * Internal href: a SiteLink. https: href: plain anchor. null: the page is not built yet, so
 * muted text with a screen-reader "(בקרוב)", never a link (D71). The muted colour is
 * `--muted-text`, set by the caller for its background.
 */
export function MaybeLink({ href, children, className }: Props) {
  if (href === null) {
    return (
      <span className={cx(styles.muted, className)}>
        {children}
        <span className="sr-only"> (בקרוב)</span>
      </span>
    );
  }
  if (href.startsWith("https:")) {
    return (
      <a href={href} rel="noopener" className={className}>
        {children}
      </a>
    );
  }
  return (
    <SiteLink href={href} className={className}>
      {children}
    </SiteLink>
  );
}
