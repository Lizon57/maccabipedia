import { cupLegend } from "@/components/ui/cup-legend";
import { DropRow } from "@/components/ui/drop-row";
import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import { ListWait } from "@/components/ui/waiting/list-wait";
import {
  FAIL_FILTERED_TEXT,
  FAIL_TEXT,
  FILTER_CLEAR,
  FILTER_CLEAR_CHOSEN,
  PLAYERS_FAIL_TITLE,
  PLAYERS_WAIT,
  TITLED_TITLE,
} from "@/lib/labels";
import type { TitledModel } from "@/lib/titled-players";
import { TITLES_FILTER_NAMES } from "@/lib/titles/filters";
import { TitledList } from "./titled-list";
import styles from "./titled-players.module.css";

/** "שיאני התארים" (T93): the player with the most titles on a stage, the next few under him, each
 * with his titles by the cup, and everyone at a press. The same section in the trophy cabinet and on
 * the players portal, where it is the tab's main list and does not fold (T112). The page draws the `CupDefs` of `model.cups`. */
export function TitledPlayers({ model, level }: { model: TitledModel; level: 2 | 3 }) {
  return (
    <div className={styles.block}>
      <SectionCard
        id={model.id}
        title={TITLED_TITLE}
        level={level}
        fold={level === 2}
        note={model.countText}
        legend={[cupLegend(model.cups)]}
        card="flush"
      >
        {model.drops.length > 0 && (
          <div className={styles.filters}>
            <DropRow drops={model.drops} anchor={model.id} className={styles.drops} />
            {model.clearInRow && model.clearHref !== null && model.rows.length > 0 && (
              <SiteLink href={model.clearHref} scroll={false} className={styles.clear}>
                {FILTER_CLEAR}
              </SiteLink>
            )}
          </div>
        )}
        {/* The list alone waits for a filter: the drop-downs over it keep the focus. */}
        <ListWait
          text={PLAYERS_WAIT}
          keep={TITLES_FILTER_NAMES}
          failure={{
            title: PLAYERS_FAIL_TITLE,
            text: model.clearHref === null ? FAIL_TEXT : FAIL_FILTERED_TEXT,
          }}
        >
          {model.rows.length === 0 ? (
            <div className={styles.none}>
              <p>{model.empty}</p>
              {model.clearHref !== null && (
                <SiteLink href={model.clearHref} scroll={false} className={styles.clear}>
                  {FILTER_CLEAR_CHOSEN}
                </SiteLink>
              )}
            </div>
          ) : (
            <TitledList key={model.listKey} model={model} />
          )}
        </ListWait>
      </SectionCard>
    </div>
  );
}
