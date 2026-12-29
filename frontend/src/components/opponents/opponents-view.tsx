import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { FilterPanel } from "@/components/ui/filter-panel/filter-panel";
import { ListHead } from "@/components/ui/filter-panel/list-head";
import { MoreLink } from "@/components/ui/links/more-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { RecordCard } from "@/components/ui/record-card";
import { resultLegend } from "@/components/ui/result-legend";
import { SectionCard } from "@/components/ui/section-card";
import { ListWait } from "@/components/ui/waiting/list-wait";
import type { CrumbItem } from "@/lib/crumbs";
import {
  FAIL_FILTERED_TEXT,
  FAIL_TEXT,
  moreOpponentsText,
  OPPONENTS_FAIL_TITLE,
  OPPONENTS_LIST_TITLE,
  OPPONENTS_NONE_TEXT,
  OPPONENTS_NONE_TITLE,
  OPPONENTS_TITLE,
  OPPONENTS_WAIT,
} from "@/lib/labels";
import type { OpponentsModel } from "@/lib/opponents/model";
import styles from "./opponents-view.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
  { key: "opponents", label: OPPONENTS_TITLE, href: null, plain: true },
];

const cardId = (id: number) => `opponent-${id}`;

/** The opponents portal under the header (T58): the banner, the three branches and every club as a
 * card, filtered by the panel beside them. The server picks and sorts, so only the cards on screen
 * are sent. */
export function OpponentsView({ model }: { model: OpponentsModel }) {
  const { panel, chips, cards, more } = model;
  return (
    <>
      {/* The key: another branch starts the banner again, at its own slide. */}
      <TeamBanner key={model.sport} slides={model.slides} crumbs={CRUMBS} label="באנר היריבות" />
      <PageColumn className={styles.page}>
        <BranchHead title={OPPONENTS_TITLE} sport={model.sport} hrefs={model.branchHrefs} />
        <div id="results">
          <SectionCard
            id="all-opponents"
            title={OPPONENTS_LIST_TITLE}
            legend={cards.length === 0 ? [] : [resultLegend(model)]}
            action={<span className={styles.total}>{model.total}</span>}
          >
            <FilterPanel key={model.sport} model={panel}>
              <ListHead
                found={model.found}
                sorts={model.sorts}
                chips={chips}
                clearHref={panel.clearHref}
              />
              <ListWait
                text={OPPONENTS_WAIT}
                failure={{
                  title: OPPONENTS_FAIL_TITLE,
                  text: chips.length > 0 ? FAIL_FILTERED_TEXT : FAIL_TEXT,
                }}
                keep={["show"]}
              >
                {cards.length === 0 ? (
                  <p className={styles.none}>
                    <b>{OPPONENTS_NONE_TITLE}</b>
                    <br />
                    {OPPONENTS_NONE_TEXT}
                  </p>
                ) : (
                  <ul className={styles.cards}>
                    {cards.map(({ id, country, ...card }) => (
                      <RecordCard key={id} id={cardId(id)} card={{ ...card, place: country }} />
                    ))}
                  </ul>
                )}
                {more !== null && (
                  <div className={styles.more}>
                    <MoreLink
                      href={more.href}
                      focusId={cardId(more.focusId)}
                      className={pill("navy")}
                    >
                      {moreOpponentsText(more.left)}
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
