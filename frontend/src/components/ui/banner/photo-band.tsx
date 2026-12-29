import type { CSSProperties, ReactNode } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { PageColumn } from "@/components/ui/page-column";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import styles from "./photo-band.module.css";

/** `focus` is the part of the photo kept in view (`object-position`); `focusWide` replaces it from
 * 48rem. */
export type BandPhoto = { src: string; srcSet: string; focus: string; focusWide?: string };

/** The breadcrumb chip of a band. A banner whose slides change keeps one of these outside them. */
export function BandCrumbs({ items }: { items: CrumbItem[] }) {
  return (
    <div className={styles.crumbs}>
      <PageColumn>
        <Breadcrumb items={items} />
      </PageColumn>
    </div>
  );
}

type Props = {
  /** Null: the photo is not fetched yet (a banner's other slides wait for the page to load), or we
   * have no address of pictures. */
  photo: BandPhoto | null;
  /** The first photo is the page's biggest picture and is fetched first. */
  first?: boolean;
  /** A breadcrumb of the band's own; a banner passes none and keeps its own. */
  crumbs?: CrumbItem[];
  className?: string;
  children: ReactNode;
};

/** A photo under a shade with words on it (no script: the cabinet's low banner, and every slide of
 * the portal's banner). Sized through the custom properties in `photo-band.module.css`. */
export function PhotoBand({ photo, first = true, crumbs, className, children }: Props) {
  return (
    <div className={cx(styles.band, className)}>
      {photo !== null && (
        // biome-ignore lint/performance/noImgElement: our own sized files, through `lib/pictures.ts`; D21
        <img
          className={styles.photo}
          src={photo.src}
          srcSet={photo.srcSet}
          // A phone is told less than it shows, so at pixel ratio 3 one of 360 to 440px takes the
          // 1080 and not the 1280 (checked by eye: no difference).
          sizes="(width < 48rem) 80vw, 100vw"
          alt=""
          decoding="async"
          fetchPriority={first ? "high" : "low"}
          style={
            {
              "--band-focus": photo.focus,
              "--band-focus-wide": photo.focusWide ?? photo.focus,
            } as CSSProperties
          }
        />
      )}
      <div className={styles.shade} aria-hidden="true" />
      <PageColumn className={styles.column}>{children}</PageColumn>
      {crumbs !== undefined && <BandCrumbs items={crumbs} />}
    </div>
  );
}
