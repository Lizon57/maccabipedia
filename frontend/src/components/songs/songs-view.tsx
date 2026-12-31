import { Banner } from "@/components/ui/banner/banner";
import { Disclaimer } from "@/components/ui/disclaimer";
import { PageColumn } from "@/components/ui/page-column";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { ListWait } from "@/components/ui/waiting/list-wait";
import type { CrumbItem } from "@/lib/crumbs";
import { SONGS_FAIL_TITLE } from "@/lib/labels";
import { tocOn } from "@/lib/page-features";
import { SHOW_PARAM } from "@/lib/songs/filters";
import type { SongsModel } from "@/lib/songs/model";
import { FilterBox } from "./filter-box";
import { Results } from "./results";
import { ShelfView } from "./shelf";
import styles from "./songs-view.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
  { key: "songs", label: "שירים", href: null, plain: true },
];

/** The songs portal under the header: the banner, the box over its edge, the disclaimer, then the
 * shelves with their table of contents, or the results when anything is filtered. */
export function SongsView({ model }: { model: SongsModel }) {
  const { filters, results, pictureOf } = model;
  return (
    <>
      <Banner slides={model.slides} crumbs={CRUMBS} label="באנר השירים" />
      <PageToc parts={model.toc} on={tocOn("songs", model.toc.length)}>
        <PageColumn className={styles.under}>
          <h1 className="sr-only">פורטל השירים</h1>
          <FilterBox
            filters={filters}
            counts={model.counts}
            seasons={model.seasons}
            organisations={model.organisations}
          />
          <div className={styles.disclaimer}>
            <Disclaimer />
          </div>
          <p className="sr-only" role="status">
            {results?.found ?? ""}
          </p>
          <ListWait
            text="מסננים את השירים…"
            failure={{ title: SONGS_FAIL_TITLE, text: model.failureText }}
            keep={[SHOW_PARAM]}
          >
            {results !== null ? (
              <Results model={results} pictureOf={pictureOf} />
            ) : (
              <div className={styles.shelves}>
                {model.shelves.map((shelf) => (
                  <ShelfView key={shelf.key} shelf={shelf} pictureOf={pictureOf} />
                ))}
              </div>
            )}
          </ListWait>
        </PageColumn>
      </PageToc>
    </>
  );
}
