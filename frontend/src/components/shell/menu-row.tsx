import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import type { Branch, MenuEntry } from "@/lib/nav";
import { BRANCH_LABEL } from "@/lib/nav";
import styles from "./menu-row.module.css";

/** One ball of a row: a link to that branch, or grey and hidden from screen readers while its page
 * is not built (the grey name says "(בקרוב)" once). The link is named by the item and the branch,
 * as no branch title stands above the columns. */
function Ball({ entry, branch }: { entry: MenuEntry; branch: Branch }) {
  const Icon = BRANCH_ICON[branch];
  const ball = entry.branches.find((candidate) => candidate.branch === branch);
  if (ball === undefined) return <span className={styles.ball} aria-hidden="true" />;
  if (ball.href === null) {
    return (
      <span className={styles.ball} aria-hidden="true">
        <Icon size={24} />
      </span>
    );
  }
  const name = `${entry.label}, ${BRANCH_LABEL[branch]}`;
  return (
    <SiteLink
      href={ball.href}
      className={cx(styles.ball, styles["ball-link"])}
      aria-label={name}
      title={name}
    >
      <Icon size={24} />
    </SiteLink>
  );
}

/** A line of the menu: the name (all branches), then one fixed column per branch. */
export function MenuRow({ entry, columns }: { entry: MenuEntry; columns: readonly Branch[] }) {
  return (
    <li className={styles.entry}>
      <MaybeLink href={entry.href} className={styles.name}>
        <bdi>{entry.label}</bdi>
      </MaybeLink>
      {columns.map((branch) => (
        <Ball key={branch} entry={entry} branch={branch} />
      ))}
    </li>
  );
}
