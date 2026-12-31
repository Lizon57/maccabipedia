import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { Cup, CupDefs } from "@/components/ui/cup";
import { PageColumn } from "@/components/ui/page-column";
import { RecordCards } from "@/components/ui/portal/record-card";
import { SectionCard } from "@/components/ui/section-card";
import type { CompetitionsModel } from "@/lib/competitions/model";
import { COMPETITIONS_BANNER_LABEL, COMPETITIONS_TITLE } from "@/lib/competitions/words";
import styles from "./competitions-view.module.css";

const cardId = (id: number) => `card-${id}`;

/** The competitions list (T134): the portals' banner and branch tabs, then the branch's local and
 * international competitions as cards. */
export function CompetitionsView({ model }: { model: CompetitionsModel }) {
  const crumbs = [
    { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
    { key: "competitions", label: COMPETITIONS_TITLE, href: null, plain: true },
  ];
  return (
    <>
      {/* The key: another branch starts the banner again, at its own slide. */}
      <TeamBanner
        key={model.sport}
        slides={model.slides}
        crumbs={crumbs}
        label={COMPETITIONS_BANNER_LABEL}
      />
      <PageColumn className={styles.page}>
        <CupDefs kinds={model.cups} />
        <BranchHead title={COMPETITIONS_TITLE} sport={model.sport} hrefs={model.branchHrefs} />
        <div id="results" className={styles.groups}>
          {model.groups.map((group) => (
            <SectionCard
              key={`${model.sport}-${group.id}`}
              id={group.id}
              title={group.title}
              note={group.note}
              fold={false}
            >
              <RecordCards
                cards={group.cards}
                idOf={cardId}
                drawCup={(kind, className) => <Cup kind={kind} className={className} />}
              />
            </SectionCard>
          ))}
        </div>
      </PageColumn>
    </>
  );
}
