import type { CrumbItem } from "@/lib/crumbs";
import styles from "./breadcrumb.module.css";
import { MaybeLink } from "./links/maybe-link";

/** A page's breadcrumb, light text for a dark background (the hero band, the songs banner). A step
 * with no address is muted text with a screen-reader "(בקרוב)"; a step the page's accent line
 * already says is hidden on phones (`phoneHidden`). */
export function Breadcrumb({ items }: { items: CrumbItem[] }) {
  return (
    <nav aria-label="נתיב ניווט" className={styles.crumbs}>
      <ol>
        {items.map((item) => (
          <li key={item.key} className={item.phoneHidden ? styles["phone-hidden"] : undefined}>
            {item.plain ? (
              <span className={styles["crumb-link"]}>{item.label}</span>
            ) : (
              <MaybeLink href={item.href} className={styles["crumb-link"]}>
                {item.label}
              </MaybeLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
