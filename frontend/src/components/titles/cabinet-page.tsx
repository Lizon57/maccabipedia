import Link from "next/link";
import { PhotoBand } from "@/components/ui/banner/photo-band";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { Cup, CupDefs } from "@/components/ui/cup";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import { paths } from "@/lib/routes";
import type { TitledModel } from "@/lib/titled-players";
import type { Cabinet, CabinetShelf } from "@/lib/titles/model";
import styles from "./cabinet-page.module.css";

function crumbsOf(cabinet: Cabinet): CrumbItem[] {
  return [
    { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
    { key: "titles", label: "תארים", href: paths.titles() },
    { key: "sport", label: cabinet.label, href: null, plain: true },
  ];
}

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
            <Link href={win.href} className={styles.win}>
              <Cup kind={shelf.cup} className={styles.cup} />
              <span className="sr-only">{win.spoken} </span>
              {win.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A branch's trophy cabinet (T75): the low photo banner, then a dark blue case with a shelf per
 * competition, one cup per title, newest first, each opening its season; then the players with the
 * most titles (T93). */
export function CabinetPage({ cabinet, titled }: { cabinet: Cabinet; titled: TitledModel | null }) {
  const Ball = BRANCH_ICON[cabinet.sport];
  return (
    <>
      <PhotoBand photo={cabinet.photo} crumbs={crumbsOf(cabinet)} className={styles.band}>
        <h1 className={styles.title}>ארון התארים</h1>
        <p className={styles.lead}>{cabinet.lead}</p>
      </PhotoBand>
      <div className={styles.page}>
        <PageColumn>
          <CupDefs
            kinds={[
              ...cabinet.shelves.map((shelf) => shelf.cup),
              ...(titled?.cups.map(({ cup }) => cup) ?? []),
            ]}
          />
          <section className={styles.cabinet} aria-labelledby="cabinet-title">
            <h2 id="cabinet-title" className={styles.bar}>
              <Ball size={20} />
              {cabinet.label}
              <small>{cabinet.totalText}</small>
            </h2>
            <div className={styles.cases}>
              {cabinet.shelves.map((shelf) => (
                <ShelfCase key={shelf.key} shelf={shelf} />
              ))}
            </div>
            {cabinet.promotions.length > 0 && (
              <p className={styles.promotions}>
                {cabinet.promotionsText}{" "}
                {cabinet.promotions.map((win, index) => (
                  <span key={win.label}>
                    {index > 0 && " · "}
                    <Link href={win.href} className={styles["promotion-link"]}>
                      {win.label}
                    </Link>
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
          <nav className={styles.others} aria-label="ארונות של ענפים אחרים">
            <span>עוד ארונות:</span>
            {cabinet.others.map((other) => {
              const OtherBall = BRANCH_ICON[other.sport];
              return (
                <Link
                  key={other.sport}
                  href={other.href}
                  className={cx(pill("navy"), styles["other-link"])}
                >
                  {other.label}
                  <OtherBall size={18} />
                </Link>
              );
            })}
          </nav>
        </PageColumn>
      </div>
    </>
  );
}
