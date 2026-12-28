import { Banner } from "@/components/ui/banner/banner";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { tabStrip } from "@/components/ui/tabs/tab-strip";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import {
  PLAYERS_BRANCHES_LABEL,
  PLAYERS_TAB_LABEL,
  PLAYERS_TABS_LABEL,
  PLAYERS_TITLE,
  SPORT_LABEL,
} from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { TABS } from "@/lib/players/address";
import type { PlayersModel } from "@/lib/players/model";
import { paths } from "@/lib/routes";
import { LeadersView } from "./leaders-view";
import { ListView } from "./list-view";
import styles from "./players-view.module.css";
import { SquadView } from "./squad-view";

const CRUMBS: CrumbItem[] = [
  { key: "people", label: "שחקנים וצוות", href: null, plain: true },
  { key: "players", label: PLAYERS_TITLE, href: null, plain: true },
];

/** The players portal under the header (T44): the banner, the three branches, the tabs and the open
 * tab. The branches and the tabs are links, so Back, sharing and a page without scripts work. A
 * branch change keeps the tab and drops the filters. */
export function PlayersView({ model }: { model: PlayersModel }) {
  const { filters, content } = model;
  const { sport, tab } = filters;
  return (
    <>
      <div className={styles.banner}>
        <Banner slides={model.slides} crumbs={CRUMBS} label="באנר השחקנים" />
      </div>
      <PageColumn className={styles.page}>
        <div className={styles.top}>
          <h1 className={styles.title}>{PLAYERS_TITLE}</h1>
          <nav aria-label={PLAYERS_BRANCHES_LABEL} className={styles.branches}>
            {SPORTS.map((branch) => {
              const Ball = BRANCH_ICON[branch];
              return (
                <SiteLink
                  key={branch}
                  href={paths.players({ sport: branch, tab })}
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
        <nav aria-label={PLAYERS_TABS_LABEL} className={tabStrip.list}>
          {TABS.map((each) => (
            <SiteLink
              key={each}
              href={paths.players({ sport, tab: each })}
              scroll={false}
              aria-current={each === tab ? "page" : undefined}
              className={tabStrip.tab}
            >
              {PLAYERS_TAB_LABEL[each]}
            </SiteLink>
          ))}
        </nav>
        {content.tab === "squad" && <SquadView model={content.squad} />}
        {content.tab === "leaders" && <LeadersView sport={sport} content={content} />}
        {content.tab === "all" && <ListView filters={filters} content={content} />}
      </PageColumn>
    </>
  );
}
