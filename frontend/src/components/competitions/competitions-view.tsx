import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { CupDefs } from "@/components/ui/cup";
import { DropAddress } from "@/components/ui/drop-pick";
import { DropRow } from "@/components/ui/drop-row";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import { CupGround } from "@/components/ui/tile/cup-ground";
import { Tiles } from "@/components/ui/tile/tiles";
import type { CompetitionsModel } from "@/lib/competitions/model";
import { COMPETITIONS_BANNER_LABEL, COMPETITIONS_TITLE } from "@/lib/competitions/words";
import styles from "./competitions-view.module.css";

const cardId = (id: number) => `card-${id}`;

/** The competitions list (T134): the portals' banner and branch tabs, then the branch's local and
 * international competitions as tiles. */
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
        {model.cups.length > 0 && <CupDefs kinds={model.cups} />}
        <BranchHead title={COMPETITIONS_TITLE} sport={model.sport} hrefs={model.branchHrefs} />
        <div id="results" className={styles.groups}>
          <DropAddress>
            <DropRow drops={model.drops} />
          </DropAddress>
          {model.groups.map((group) => (
            <SectionCard
              key={`${model.sport}-${group.id}`}
              id={group.id}
              title={group.title}
              note={group.note}
              fold={false}
            >
              <Tiles
                tiles={group.tiles}
                look={model.look}
                idOf={cardId}
                groundOf={(id) => {
                  const tile = group.tiles.find((each) => each.id === id);
                  return tile && <CupGround cup={tile.cup} won={tile.won} />;
                }}
              />
            </SectionCard>
          ))}
        </div>
      </PageColumn>
    </>
  );
}
