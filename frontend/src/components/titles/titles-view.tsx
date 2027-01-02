import { Banner } from "@/components/ui/banner/banner";
import { CupDefs } from "@/components/ui/cup";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { CrumbItem } from "@/lib/crumbs";
import type { TitlesModel } from "@/lib/titles/model";
import { HowMany } from "./how-many";
import { LatestSection } from "./latest-section";
import styles from "./titles-view.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
  { key: "titles", label: "תארים", href: null, plain: true },
];

/** The titles portal (T75): the banner with a slide a branch, how many of each title, and the
 * latest titles. All drawn on the server; the banner is the only script. */
export function TitlesView({ model }: { model: TitlesModel }) {
  return (
    <>
      <div className={styles.banner}>
        <Banner slides={model.slides} crumbs={CRUMBS} label="באנר התארים" />
      </div>
      <PageColumn>
        <h1 className="sr-only">תארים</h1>
        <CupDefs kinds={model.cups} />
        <PageSections>
          <HowMany cards={model.cards} drops={model.drops} />
          {model.stage !== null && <LatestSection stage={model.stage} before={model.before} />}
        </PageSections>
      </PageColumn>
    </>
  );
}
