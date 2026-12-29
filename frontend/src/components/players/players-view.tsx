import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { tabStrip } from "@/components/ui/tabs/tab-strip";
import type { CrumbItem } from "@/lib/crumbs";
import { PLAYERS_TAB_LABEL, PLAYERS_TABS_LABEL, PLAYERS_TITLE } from "@/lib/labels";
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
      <TeamBanner slides={model.slides} crumbs={CRUMBS} label="באנר השחקנים" />
      <PageColumn className={styles.page}>
        <BranchHead title={PLAYERS_TITLE} sport={sport} hrefs={model.branchHrefs} />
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
