import type { ReactNode } from "react";
import { Banner } from "@/components/ui/banner/banner";
import { PageColumn } from "@/components/ui/page-column";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { ListWait } from "@/components/ui/waiting/list-wait";
import type { BannerSlide } from "@/lib/banner-slide";
import { SHOW_PARAM } from "@/lib/browse";
import type { CrumbItem } from "@/lib/crumbs";
import type { TocOn } from "@/lib/page-features";
import type { TocPart } from "@/lib/page-toc";
import styles from "./browse-view.module.css";

type Props = {
  banner: { slides: BannerSlide[]; crumbs: CrumbItem[]; label: string };
  /** The page's name, for a reader who does not see the banner. */
  title: string;
  /** The shelves as the table of contents, and whether the page draws it. */
  toc: { parts: TocPart[]; on: TocOn };
  /** The portal's filter box. */
  box: ReactNode;
  /** A portal's note on its content, under the box; the room for it stays without one. */
  disclaimer?: ReactNode;
  /** How many the filters pick, said to a screen reader; empty over the shelves. */
  found: string;
  waiting: { text: string; failure: { title: string; text: string } };
  /** The results when anything is filtered; else null, and the shelves are drawn. */
  results: ReactNode;
  shelves: ReactNode;
};

/** A portal under the header: the banner, the box over its edge, its note, then the shelves with
 * their table of contents, or the results when anything is filtered. */
export function BrowseView(props: Props) {
  const { banner, title, toc, box, disclaimer, found, waiting, results, shelves } = props;
  return (
    <>
      <Banner slides={banner.slides} crumbs={banner.crumbs} label={banner.label} />
      <PageToc parts={toc.parts} on={toc.on}>
        <PageColumn className={styles.under}>
          <h1 className="sr-only">{title}</h1>
          {box}
          <div className={styles.disclaimer}>{disclaimer}</div>
          <p className="sr-only" role="status">
            {found}
          </p>
          <ListWait text={waiting.text} failure={waiting.failure} keep={[SHOW_PARAM]}>
            {results ?? <div className={styles.shelves}>{shelves}</div>}
          </ListWait>
        </PageColumn>
      </PageToc>
    </>
  );
}
