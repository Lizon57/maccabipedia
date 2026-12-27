import { Banner } from "@/components/ui/banner/banner";
import { Disclaimer } from "@/components/ui/disclaimer";
import { ListWait } from "@/components/ui/list-wait";
import { PageColumn } from "@/components/ui/page-column";
import type { SongRow } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { paths } from "@/lib/routes";
import { bannerSlides } from "@/lib/songs/banner";
import { UNKNOWN_SEASON_LABEL } from "@/lib/songs/card";
import { type Filters, isFiltered, SHOW_PARAM } from "@/lib/songs/filters";
import { organisationOptions, seasonOptions, selectSongs } from "@/lib/songs/select";
import { buildShelves } from "@/lib/songs/shelves";
import { stillOf } from "@/lib/songs/stills";
import { FilterBox } from "./filter-box";
import { foundText, Results } from "./results";
import { ShelfView } from "./shelf";
import styles from "./songs-page.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
  { key: "songs", label: "שירים", href: null, plain: true },
];

const pictureOf = (song: SongRow) => stillOf(song.youtube_id);

/** The songs portal under the header: the banner, the box over its edge, the disclaimer, then the
 * shelves, or the results when anything is filtered. Drawn on the server from the address: the
 * browser never gets the full list. */
export function SongsPage({ rows, filters }: { rows: readonly SongRow[]; filters: Filters }) {
  const filtered = isFiltered(filters);
  const selection = selectSongs(rows, filters);
  const slides = bannerSlides(rows).map(({ address, ...slide }) => ({
    ...slide,
    href: paths.songs(address),
  }));
  return (
    <>
      <Banner slides={slides} crumbs={CRUMBS} label="באנר השירים" />
      <PageColumn className={styles.under}>
        <h1 className="sr-only">פורטל השירים</h1>
        <FilterBox
          filters={filters}
          counts={selection.counts}
          seasons={seasonOptions(rows, UNKNOWN_SEASON_LABEL)}
          organisations={organisationOptions(rows)}
        />
        <div className={styles.disclaimer}>
          <Disclaimer />
        </div>
        <p className="sr-only" role="status">
          {filtered ? foundText(selection.matches.length) : ""}
        </p>
        <ListWait
          text="מסננים את השירים…"
          failure={{
            title: "השירים לא נטענו",
            text: filtered ? "הסינון שבחרתם נשמר. אפשר לנסות שוב." : "אפשר לנסות שוב.",
          }}
          keep={[SHOW_PARAM]}
        >
          {filtered ? (
            <Results matches={selection.matches} filters={filters} pictureOf={pictureOf} />
          ) : (
            <div className={styles.shelves}>
              {buildShelves(rows, (song) => stillOf(song.youtube_id) !== null).map((shelf) => (
                <ShelfView key={shelf.key} shelf={shelf} pictureOf={pictureOf} />
              ))}
            </div>
          )}
        </ListWait>
      </PageColumn>
    </>
  );
}
