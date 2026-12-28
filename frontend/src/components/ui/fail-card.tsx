import { cx } from "@/lib/cx";
import type { PageLink } from "@/lib/nav";
import { paths } from "@/lib/routes";
import styles from "./fail-card.module.css";
import { LogoArt } from "./logo-art";

type Props = {
  title: string;
  text: string;
  /** The title's level: 1 for a whole page, 2 for a list in a page. */
  level?: 1 | 2;
  /** Given: "נסו שוב" is a button that calls it. Not given: a plain link to the same address, which
   * needs no script. */
  onRetry?: () => void;
  /** Ways on, for a page that trying again cannot bring (the 404): they stand instead of "נסו
   * שוב". Plain links, a row for each group; the second group stands one under the other on a
   * phone. */
  links?: PageLink[][];
  /** A link "לעמוד הראשי", for a card that stands for the whole page. A plain link: after a failure a clean load is the safest way. */
  home?: boolean;
  /** A reason for the developer, given in development only. */
  note?: string;
  className?: string;
};

/** The card of a page or a list that did not come (T61): the 503 page, the error pages, and the
 * loaders when the connection is lost all show this one. It must not need scripts or the API. */
export function FailCard({
  title,
  text,
  level = 1,
  onRetry,
  home = false,
  links,
  note,
  className,
}: Props) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <section className={cx(styles.card, className)} aria-labelledby="fail-title">
      <div className={styles.logo}>
        <LogoArt tone="pale" />
      </div>
      <Title id="fail-title" className={styles.title}>
        {title}
      </Title>
      <p className={styles.text}>{text}</p>
      {note ? <p className={styles.note}>{note}</p> : null}
      {links !== undefined ? (
        <div className={styles.links}>
          {links.map((group, at) => (
            <ul key={group[0]?.href} className={cx(styles.group, at > 0 && styles.stacked)}>
              {group.map((link) => (
                <li key={link.href}>
                  <a className={styles.home} href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : onRetry ? (
        <button type="button" className={styles.retry} onClick={onRetry}>
          נסו שוב
        </button>
      ) : (
        // biome-ignore lint/a11y/useValidAnchor: href="" is the same address, query included, with no script
        <a className={styles.retry} href="">
          נסו שוב
        </a>
      )}
      {home ? (
        <a className={styles.home} href={paths.home()}>
          לעמוד הראשי
        </a>
      ) : null}
    </section>
  );
}
