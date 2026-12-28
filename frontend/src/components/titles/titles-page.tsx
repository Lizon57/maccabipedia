import { Banner } from "@/components/ui/banner/banner";
import { CupDefs } from "@/components/ui/cup";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { TitlesPage as TitlesAnswer } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { bannerSlides, latestModel, sportCards } from "@/lib/titles/model";
import { HowMany } from "./how-many";
import { LatestSection } from "./latest-section";
import styles from "./titles-page.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
  { key: "titles", label: "תארים", href: null, plain: true },
];

/** The titles portal (T75): the banner with a slide a branch, how many of each title, and the
 * latest titles. All drawn on the server; the banner is the only script. */
export function TitlesPage({ page }: { page: TitlesAnswer }) {
  const latest = latestModel(page);
  const drawn = [latest.stage, ...latest.before].flatMap((entry) =>
    entry === null ? [] : [entry.cup],
  );
  return (
    <>
      <div className={styles.banner}>
        <Banner slides={bannerSlides(page)} crumbs={CRUMBS} label="באנר התארים" />
      </div>
      <PageColumn>
        <h1 className="sr-only">תארים</h1>
        <CupDefs kinds={drawn} />
        <PageSections>
          <HowMany cards={sportCards(page)} />
          {latest.stage !== null && <LatestSection stage={latest.stage} before={latest.before} />}
        </PageSections>
      </PageColumn>
    </>
  );
}
