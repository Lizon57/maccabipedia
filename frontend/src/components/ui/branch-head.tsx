import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import type { Sport } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import { BRANCHES_LABEL, SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import styles from "./branch-head.module.css";

/** A portal's `<h1>` with the three branches beside it (players, seasons). The branches are links,
 * so Back, sharing and a page without scripts work. */
export function BranchHead({
  title,
  sport,
  hrefs,
}: {
  title: string;
  sport: Sport;
  hrefs: Readonly<Record<Sport, string>>;
}) {
  return (
    <div className={styles.top}>
      <h1 className={styles.title}>{title}</h1>
      <nav aria-label={BRANCHES_LABEL} className={styles.branches}>
        {SPORTS.map((branch) => {
          const Ball = BRANCH_ICON[branch];
          return (
            <SiteLink
              key={branch}
              href={hrefs[branch]}
              scroll={false}
              aria-current={branch === sport ? "page" : undefined}
              className={cx(pill(branch === sport ? "accent-framed" : "white"), styles.branch)}
            >
              <Ball size={19} />
              {SPORT_LABEL[branch]}
            </SiteLink>
          );
        })}
      </nav>
    </div>
  );
}
