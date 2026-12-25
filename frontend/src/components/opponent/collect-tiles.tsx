import Link from "next/link";
import type { ReactNode } from "react";
import { SectionCard } from "@/components/ui/section-card";
import { SideScroll } from "@/components/ui/side-scroll";
import { COLLECT_TILES, COLLECT_TITLE, itemsText, SOON } from "@/lib/labels";
import styles from "./collect-tiles.module.css";

type TileProps = {
  name: string;
  drawing: ReactNode;
  /** The number of items of this kind, when known: 0 is a number. Without it the tile says
   * "(בקרוב)" and is no link. */
  count?: number;
  /** Where the items are listed; a tile with a count and an address is a link. */
  href?: string;
};

/** One collectible kind: a drawing on blue, its name, and the number of items (T57 fills them in). */
export function CollectTile({ name, drawing, count, href }: TileProps) {
  const body = (
    <>
      <span className={styles.art} aria-hidden="true">
        {drawing}
      </span>
      <span className={styles.name}>{name}</span>
      {count === undefined ? (
        <span className={styles.soon}>{SOON}</span>
      ) : (
        <span className={styles.count}>{itemsText(count)}</span>
      )}
    </>
  );
  return (
    <li className={styles.item}>
      {href !== undefined && count !== undefined ? (
        <Link href={href} className={styles.tile}>
          {body}
        </Link>
      ) : (
        <div className={styles.tile}>{body}</div>
      )}
    </li>
  );
}

const DRAWINGS: Record<(typeof COLLECT_TILES)[number], ReactNode> = {
  "כרזת משחק": (
    <svg viewBox="0 0 100 90" aria-hidden="true">
      <rect className={styles.yellow} x="24" y="8" width="52" height="74" />
      <circle className={styles.blue} cx="50" cy="36" r="14" />
      <path className={styles.line} d="M32 60h36M32 67h36M38 74h24" />
    </svg>
  ),
  "כרטיס משחק": (
    <svg viewBox="0 0 100 90" aria-hidden="true">
      <path className={styles.white} d="M12 28h76v12a6 6 0 0 0 0 12v12H12V52a6 6 0 0 0 0-12z" />
      <path className={styles.dash} d="M66 30v32" />
      <path className={styles.line} d="M22 40h32M22 47h24M22 54h28" />
    </svg>
  ),
  "תוכניית משחק": (
    <svg viewBox="0 0 100 90" aria-hidden="true">
      <rect className={styles.white} x="26" y="10" width="48" height="70" rx="2" />
      <rect className={styles.yellow} x="26" y="10" width="48" height="16" />
      <rect className={styles.pale} x="33" y="34" width="34" height="22" />
      <path className={styles.line} d="M33 64h34M33 71h22" />
    </svg>
  ),
  "צעיף משחק": (
    <svg viewBox="0 0 100 90" aria-hidden="true">
      <path className={styles.yellow} d="M20 20h60v18H20z" />
      <path className={styles.yellow} d="M20 38h18v36H20zM62 38h18v26H62z" />
      <path className={styles.stripe} d="M20 52h18M20 62h18M62 48h18M44 20v18M56 20v18" />
      <path className={styles.fringe} d="M22 74v8M29 74v8M36 74v8M64 64v8M71 64v8M78 64v8" />
    </svg>
  ),
};

const HEADING = "opponent-collect";

/** "פריטי אספנות": the four kinds of collectible a game leaves behind. Until the collection
 * exists (T57) every tile says "(בקרוב)". The row scrolls sideways on a phone. */
export function CollectTiles() {
  return (
    <SectionCard id={HEADING} title={COLLECT_TITLE} bar>
      <SideScroll className={styles.scroll} label={COLLECT_TITLE}>
        <ul className={styles.list}>
          {COLLECT_TILES.map((name) => (
            <CollectTile key={name} name={name} drawing={DRAWINGS[name]} />
          ))}
        </ul>
      </SideScroll>
    </SectionCard>
  );
}
