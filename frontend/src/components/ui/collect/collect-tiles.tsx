import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import type { CollectItems } from "@/lib/collect";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  COLLECT_TILES,
  COLLECT_TITLE,
  itemsText,
  itemsWord,
  SONGS_TILE_NAME,
  SOON,
  songsWord,
  type TileKind,
} from "@/lib/labels";
import { COLLECT_ART } from "./collect-art";
import styles from "./collect-tiles.module.css";

type TileProps = {
  kind: TileKind;
  name: string;
  /** The number of items of this group. Without it, or at 0, the tile says "(בקרוב)" and is no
   * link: a tile never shows 0. */
  count?: number;
  /** Where the items are listed; a tile with items and an address is a link (never at 0). */
  href?: string;
  /** The word beside the number; "פריט" / "פריטים" unless the tile counts something else. */
  unit?: (count: number) => string;
};

/** One collectible group: its name, one tilted drawing, and the number of its items. */
export function CollectTile({ kind, name, count, href, unit = itemsWord }: TileProps) {
  const body = (
    <>
      <span className={styles.art} aria-hidden="true">
        {COLLECT_ART[kind]}
      </span>
      <span className={styles.name}>{name}</span>{" "}
      {count === undefined || count === 0 ? (
        <span className={styles.soon}>{SOON}</span>
      ) : (
        <span className={cx(styles.figure, count > 999 && styles.big)}>
          <span className={styles.number}>{formatNumber(count)}</span>{" "}
          <span className="sr-only">{unit(count)}</span>
        </span>
      )}
    </>
  );
  return (
    <li className={cx(styles.item, styles[kind])}>
      {href !== undefined && count !== undefined && count > 0 ? (
        <SiteLink href={href} className={styles.tile}>
          {body}
        </SiteLink>
      ) : (
        <div className={styles.tile}>{body}</div>
      )}
    </li>
  );
}

/** "פריטי אספנות": one tile per group of collectibles, shared by the opponent and the season pages.
 * A group with no items (left out of `items`) says "(בקרוב)"; the total is the sum of the numbers
 * shown, and with none shown there is no total. `id` is the heading's id (the fold's state is kept
 * under it); the total is the closed bar's count, or with `totalInBar` always on it. */
export function CollectTiles({
  id,
  items = {},
  songs,
  totalInBar = false,
}: {
  id: string;
  /** The total stands in the bar, open or closed (the opponent page). */
  totalInBar?: boolean;
  items?: CollectItems;
  /** The season page's songs tile (T68), last: the number of songs and the page listing them.
   * Not part of the total, which counts collectibles. Left out when there is none. */
  songs?: { count: number; href: string };
}) {
  const shown = COLLECT_TILES.map(({ kind }) => items[kind]?.count ?? 0).filter(
    (count) => count > 0,
  );
  const totalText = shown.length === 0 ? null : itemsText(shown.reduce((sum, c) => sum + c, 0));
  return (
    <SectionCard
      id={id}
      title={COLLECT_TITLE}
      {...(totalInBar ? { note: totalText ?? undefined } : { count: totalText })}
    >
      <ul className={cx(styles.list, songs !== undefined && styles.five)}>
        {COLLECT_TILES.map(({ kind, name }) => (
          <CollectTile
            key={kind}
            kind={kind}
            name={items[kind]?.name ?? name}
            count={items[kind]?.count}
            href={items[kind]?.href}
          />
        ))}
        {songs !== undefined && (
          <CollectTile
            kind="record"
            name={SONGS_TILE_NAME}
            count={songs.count}
            href={songs.href}
            unit={songsWord}
          />
        )}
      </ul>
    </SectionCard>
  );
}
