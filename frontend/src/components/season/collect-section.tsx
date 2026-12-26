import { CollectTiles } from "@/components/ui/collect/collect-tiles";
import { PageColumn } from "@/components/ui/page-column";
import { COLLECT_HEADING } from "@/lib/season/section-ids";
import styles from "./collect-section.module.css";

/** "פריטי אספנות": the collectible tiles under a folding title bar, first on the page, above the
 * squad, and after them the songs tile when the season has songs. The block itself is shared
 * (`components/ui/collect/`); T57 passes it the counts. */
export function CollectSection({ songs }: { songs?: { count: number; href: string } }) {
  return (
    <PageColumn className={styles.root}>
      <CollectTiles id={COLLECT_HEADING} fold songs={songs} />
    </PageColumn>
  );
}
