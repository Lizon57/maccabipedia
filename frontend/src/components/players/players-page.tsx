import { Banner } from "@/components/ui/banner/banner";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { SiteLink } from "@/components/ui/site-link";
import { tabStrip } from "@/components/ui/tab-strip";
import type { CurrentSquad, PlayerLeaders, PlayerList, PlayerTitles } from "@/lib/api/types";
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
import { type PlayersFilters, TABS } from "@/lib/players/address";
import { playersSlides } from "@/lib/players/banner";
import { paths } from "@/lib/routes";
import { LeadersView } from "./leaders-view";
import { ListView } from "./list-view";
import styles from "./players-page.module.css";
import { SquadView } from "./squad-view";

const CRUMBS: CrumbItem[] = [
  { key: "people", label: "שחקנים וצוות", href: null, plain: true },
  { key: "players", label: PLAYERS_TITLE, href: null, plain: true },
];

/** The open tab's answer. */
export type PlayersContent =
  | { tab: "squad"; squad: CurrentSquad; today: string }
  | { tab: "leaders"; leaders: PlayerLeaders; titles: PlayerTitles }
  | { tab: "all"; list: PlayerList };

type Props = { filters: PlayersFilters; content: PlayersContent };

/** The players portal under the header (T44): the banner, the three branches, the tabs and the open
 * tab. The branches and the tabs are links, so Back, sharing and a page without scripts work. A
 * branch change keeps the tab and drops the filters. */
export function PlayersPage({ filters, content }: Props) {
  const { sport, tab } = filters;
  return (
    <>
      <div className={styles.banner}>
        <Banner slides={playersSlides()} crumbs={CRUMBS} label="באנר השחקנים" />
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
        {content.tab === "squad" && <SquadView squad={content.squad} today={content.today} />}
        {content.tab === "leaders" && (
          <LeadersView leaders={content.leaders} titles={content.titles} />
        )}
        {content.tab === "all" && <ListView rows={content.list.players} filters={filters} />}
      </PageColumn>
    </>
  );
}
