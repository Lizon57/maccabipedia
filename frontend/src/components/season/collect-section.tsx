import { CollectTiles } from "@/components/ui/collect/collect-tiles";
import { PageColumn } from "@/components/ui/page-column";
import type { CollectItems } from "@/lib/collect";
import { COLLECT_HEADING } from "@/lib/season/section-ids";
import styles from "./collect-section.module.css";

/** "פריטי אספנות": the collectible tiles under a folding title bar, first on the page, above the
 * squad, and after them the songs tile when the season has songs. The block itself is shared
 * (`components/ui/collect/`); the counts are the season's own (T57). */
export function CollectSection({
  items,
  songs,
}: {
  items: CollectItems;
  songs?: { count: number; href: string };
}) {
  return (
    <PageColumn className={styles.root}>
      <CollectTiles id={COLLECT_HEADING} fold items={items} songs={songs} />
    </PageColumn>
  );
}
