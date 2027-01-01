import type { ReactNode } from "react";
import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { FilterPanel } from "@/components/ui/filter-panel/filter-panel";
import { ListHead } from "@/components/ui/filter-panel/list-head";
import { MoreLink } from "@/components/ui/links/more-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import { Tiles } from "@/components/ui/tile/tiles";
import { ListWait } from "@/components/ui/waiting/list-wait";
import { FAIL_FILTERED_TEXT, FAIL_TEXT, PORTAL_NONE_TEXT, portalMoreText } from "@/lib/labels";
import type { PortalModel } from "@/lib/portal/model";
import styles from "./portal-view.module.css";

const cardId = (id: number) => `card-${id}`;

/** What a poster is drawn over: the ground of each tile, and what the page draws once for them. */
type Grounds = { groundOf: (id: number) => ReactNode; defs?: ReactNode };

/** A portal under the header (opponents T58, venues T146): the banner, the three branches and
 * everything of the branch as a tile, filtered by the panel beside them. The server picks and sorts,
 * so only the tiles on screen are sent. `children`: what comes before the list. */
export function PortalView({
  model,
  groundOf,
  defs,
  children,
}: { model: PortalModel; children?: ReactNode } & Grounds) {
  const { panel, chips, look, tiles, more, words } = model;
  const crumbs = [
    { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
    { key: "portal", label: words.title, href: null, plain: true },
  ];
  return (
    <>
      {/* The key: another branch starts the banner again, at its own slide. */}
      <TeamBanner key={model.sport} slides={model.slides} crumbs={crumbs} label={words.banner} />
      <PageColumn className={styles.page}>
        <BranchHead title={words.title} sport={model.sport} hrefs={model.branchHrefs} />
        {children}
        <div id="results">
          <SectionCard id="all" title={words.list} fold={false} note={model.total}>
            <FilterPanel key={model.sport} model={panel}>
              <ListHead
                found={model.found}
                sorts={model.sorts}
                chips={chips}
                clearHref={panel.clearHref}
              />
              <ListWait
                text={words.wait}
                failure={{
                  title: words.fail,
                  text: chips.length > 0 ? FAIL_FILTERED_TEXT : FAIL_TEXT,
                }}
                keep={["show"]}
              >
                {tiles.length === 0 ? (
                  <p className={styles.none}>
                    <b>{words.none}</b>
                    <br />
                    {PORTAL_NONE_TEXT}
                  </p>
                ) : (
                  <>
                    {defs}
                    <Tiles tiles={tiles} look={look} idOf={cardId} groundOf={groundOf} />
                  </>
                )}
                {more !== null && (
                  <div className={styles.more}>
                    <MoreLink
                      href={more.href}
                      focusId={cardId(more.focusId)}
                      className={pill("navy")}
                    >
                      {portalMoreText(words, more.left)}
                    </MoreLink>
                  </div>
                )}
              </ListWait>
            </FilterPanel>
          </SectionCard>
        </div>
      </PageColumn>
    </>
  );
}
