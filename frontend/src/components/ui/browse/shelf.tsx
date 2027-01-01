import type { ReactNode } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import { TileRow, TileRowArrows, TileRowScope } from "@/components/ui/tile-row";
import styles from "./shelf.module.css";

type Props = {
  id: string;
  title: string;
  /** The bar's link to all of the shelf's kind: null when there is none. */
  all: { href: string; label: string } | null;
  /** The tiles, each an `li`. */
  children: ReactNode;
};

/** One shelf of a portal: a blue bar with its name, the link and the row's two arrows, then the
 * tiles in a tile row (arrows, swipe). It links to an address and knows nothing of the filter
 * box. */
export function Shelf({ id, title, all, children }: Props) {
  return (
    <TileRowScope>
      <SectionCard
        id={id}
        title={title}
        action={
          <>
            {all !== null && (
              <SiteLink href={all.href} className={styles.all}>
                {all.label}
              </SiteLink>
            )}
            <TileRowArrows label={title} />
          </>
        }
      >
        <div className={styles.shelf}>
          <TileRow label={title}>{children}</TileRow>
        </div>
      </SectionCard>
    </TileRowScope>
  );
}
