import { PhotoBand } from "@/components/ui/banner/photo-band";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { Cup, CupDefs } from "@/components/ui/cup";
import { DropAddress } from "@/components/ui/drop-pick";
import { DropRow } from "@/components/ui/drop-row";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { SectionCard } from "@/components/ui/section-card";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import { ListWait } from "@/components/ui/waiting/list-wait";
import { cx } from "@/lib/cx";
import {
  FAIL_TEXT,
  FILTER_CLEAR_CHOSEN,
  TITLES_FAIL_TITLE,
  TITLES_NONE_TEXT,
  TITLES_WAIT,
} from "@/lib/labels";
import { tocOn } from "@/lib/page-features";
import { LEADER_FILTER_NAMES } from "@/lib/player-filters";
import {
  CABINET_HEADING,
  CABINET_TITLE,
  type CabinetModel,
  type CabinetShelf,
} from "@/lib/titles/model";
import { BehindSection } from "./behind-section";
import styles from "./cabinet-view.module.css";
import { ShelfCase } from "./shelf-case";

function Shelf({ shelf }: { shelf: CabinetShelf }) {
  return (
    <ul className={styles.shelf}>
      {shelf.wins.map((win) => (
        <li key={win.label}>
          <SiteLink href={win.href} className={styles.win}>
            <Cup kind={shelf.cup} className={styles.cup} />
            <span className="sr-only">{win.spoken} </span>
            {win.label}
          </SiteLink>
        </li>
      ))}
    </ul>
  );
}

/** A branch's trophy cabinet (T75): the low photo banner, then a white case with a shelf per
 * competition, one cup per title, newest first, each opening its season (on a
 * phone behind a line that opens it); then the players with the most titles (T93) and the seasons of
 * several (T113). */
export function CabinetView({ model }: { model: CabinetModel }) {
  const { titled } = model;
  const Ball = BRANCH_ICON[model.sport];
  return (
    <>
      <PhotoBand photo={model.photo} crumbs={model.crumbs} className={styles.band}>
        <h1 className={styles.title}>{CABINET_TITLE}</h1>
        <p className={styles.lead}>{model.lead}</p>
      </PhotoBand>
      <PageToc parts={model.toc} on={tocOn("cabinet", model.toc.length)}>
        <PageColumn>
          <CupDefs kinds={model.cups} />
          <DropAddress anchor={CABINET_HEADING}>
            <PageSections>
              <SectionCard
                id={CABINET_HEADING}
                title={
                  <span className={styles.branch}>
                    <Ball size={20} />
                    {model.label}
                  </span>
                }
                fold={false}
                note={model.totalText}
                card="flush"
              >
                <div className={styles.filters}>
                  <DropRow drops={model.drops} />
                </div>
                <ListWait
                  text={TITLES_WAIT}
                  failure={{ title: TITLES_FAIL_TITLE, text: FAIL_TEXT }}
                  keep={LEADER_FILTER_NAMES}
                >
                  {model.shelves.length === 0 && (
                    <div className={styles.none}>
                      <p>{TITLES_NONE_TEXT}</p>
                      <SiteLink href={model.clearHref} scroll={false}>
                        {FILTER_CLEAR_CHOSEN}
                      </SiteLink>
                    </div>
                  )}
                  <div className={styles.cases}>
                    {model.shelves.map((shelf) => (
                      <div
                        key={shelf.key}
                        className={cx(styles.place, styles[`span-${shelf.span}`])}
                      >
                        <ShelfCase
                          id={shelf.id}
                          name={shelf.name}
                          count={shelf.count}
                          last={shelf.last}
                          cup={<Cup kind={shelf.cup} />}
                        >
                          <Shelf shelf={shelf} />
                        </ShelfCase>
                      </div>
                    ))}
                  </div>
                  {model.promotions.length > 0 && (
                    <p className={styles.promotions}>
                      {model.promotionsText}{" "}
                      {model.promotions.map((win, index) => (
                        <span key={win.label}>
                          {index > 0 && " · "}
                          <SiteLink href={win.href} className={styles["promotion-link"]}>
                            {win.label}
                          </SiteLink>
                        </span>
                      ))}
                    </p>
                  )}
                </ListWait>
              </SectionCard>
              {titled !== null && <TitledPlayers model={titled} level={2} />}
              <BehindSection doubles={model.doubles} trebles={model.trebles} />
            </PageSections>
          </DropAddress>
        </PageColumn>
      </PageToc>
    </>
  );
}
