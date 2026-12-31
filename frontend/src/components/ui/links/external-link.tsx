import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./external-link.module.css";

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
  /** Draw the small "opens elsewhere" arrow after the text (default). */
  icon?: boolean;
  tabIndex?: number;
};

/** A link to another site (T49): opens in a new tab, says so to screen readers, and shows the
 * small arrow so a sighted reader knows too. `noopener` keeps the other site from reaching ours.
 * The address must be http or https: anything else is the caller's bug and is shown as text. */
export function ExternalLink({ href, children, className, icon = true, tabIndex }: Props) {
  if (!/^https?:\/\//i.test(href)) return <span className={className}>{children}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cx(styles.link, className)}
      tabIndex={tabIndex}
    >
      {children}
      {icon && (
        <span className={styles["with-icon"]}>
          {"\u00a0"}
          <svg
            className={styles.icon}
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </span>
      )}
      <span className="sr-only"> (נפתח בלשונית חדשה)</span>
    </a>
  );
}
