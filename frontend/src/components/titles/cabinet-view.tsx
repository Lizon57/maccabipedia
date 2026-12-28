import { PhotoBand } from "@/components/ui/banner/photo-band";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { Cup, CupDefs } from "@/components/ui/cup";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import { cx } from "@/lib/cx";
import type { CabinetModel, CabinetShelf } from "@/lib/titles/model";
import styles from "./cabinet-view.module.css";

function ShelfCase({ shelf }: { shelf: CabinetShelf }) {
  const headingId = shelf.id;
  return (
    <section
      className={cx(styles.case, styles[`span-${shelf.span}`], shelf.half ? styles.half : "")}
      aria-labelledby={headingId}
    >
      <h3 id={headingId} className={styles["case-title"]}>
        {shelf.name} <b>{shelf.count}</b>
      </h3>
      <ul className={styles.shelf}>
        {shelf.wins.map((win) => (
          <li key={win.key}>
            <SiteLink href={win.href} className={styles.win}>
              <Cup kind={shelf.cup} className={styles.cup} />
              <span className="sr-only">{win.spoken} </span>
              {win.label}
            </SiteLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A branch's trophy cabinet (T75): the low photo banner, then a dark blue case with a shelf per
 * competition, one cup per title, newest first, each opening its season; then the players with the
 * most titles (T93). */
export function CabinetView({ model }: { model: CabinetModel }) {
  const { titled } = model;
  const Ball = BRANCH_ICON[model.sport];
  return (
    <>
      <PhotoBand photo={model.photo} crumbs={model.crumbs} className={styles.band}>
        <h1 className={styles.title}>ארון התארים</h1>
        <p className={styles.lead}>{model.lead}</p>
      </PhotoBand>
      <div className={styles.page}>
        <PageColumn>
          <CupDefs kinds={model.cups} />
          <section className={styles.cabinet} aria-labelledby="cabinet-title">
            <h2 id="cabinet-title" className={styles.bar}>
              <Ball size={20} />
              {model.label}
              <small>{model.totalText}</small>
            </h2>
            <div className={styles.cases}>
              {model.shelves.map((shelf) => (
                <ShelfCase key={shelf.key} shelf={shelf} />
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
          </section>
          {titled !== null && (
            <div className={styles.titled}>
              <TitledPlayers model={titled} level={2} />
            </div>
          )}
        </PageColumn>
      </div>
    </>
  );
}
