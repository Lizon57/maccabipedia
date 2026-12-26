import Link from "next/link";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  COLLECT_TILES,
  COLLECT_TITLE,
  type CollectKind,
  itemsText,
  itemsWord,
  SONGS_TILE_NAME,
  SOON,
  songsWord,
  type TileKind,
} from "@/lib/labels";
import { COLLECT_ART } from "./collect-art";
import styles from "./collect-tiles.module.css";

/** What a group holds: the number of items, and the page that lists them. Until T57 nothing is passed. */
export type CollectItems = Partial<Record<CollectKind, { count: number; href?: string }>>;

type TileProps = {
  kind: TileKind;
  name: string;
  /** The number of items of this group, when known: 0 is a number. Without it the tile says
   * "(בקרוב)" and is no link. */
  count?: number;
  /** Where the items are listed; a tile with items and an address is a link (never at 0). */
  href?: string;
  /** The word beside the number; "פריט" / "פריטים" unless the tile counts something else. */
  unit?: (count: number) => string;
};

/** One collectible group: its name, one tilted drawing, and the number of its items (T57 fills them in). */
export function CollectTile({ kind, name, count, href, unit = itemsWord }: TileProps) {
  const body = (
    <>
      <span className={styles.art} aria-hidden="true">
        {COLLECT_ART[kind]}
      </span>
      <span className={styles.name}>{name}</span>{" "}
      {count === undefined ? (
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
        <Link href={href} className={styles.tile}>
          {body}
        </Link>
      ) : (
        <div className={styles.tile}>{body}</div>
      )}
    </li>
  );
}

/** "פריטי אספנות": one tile per group of collectibles, shared by the opponent and the season pages.
 * Until the collection exists (T57) every tile says "(בקרוב)"; the total shows only when every
 * group's count is known. `id` is the heading's id (the fold's state is kept under it); with `fold`
 * the bar folds and the total is its count, without it the total stands in the bar. */
export function CollectTiles({
  id,
  fold = false,
  items = {},
  songs,
}: {
  id: string;
  fold?: boolean;
  items?: CollectItems;
  /** The season page's songs tile (T68), last: the number of songs and the page listing them.
   * Not part of the total, which counts collectibles. Left out when there is none. */
  songs?: { count: number; href: string };
}) {
  const counts = COLLECT_TILES.map(({ kind }) => items[kind]?.count);
  const known = counts.filter((count): count is number => count !== undefined);
  const total =
    known.length === COLLECT_TILES.length
      ? known.reduce((sum, count) => sum + count, 0)
      : undefined;
  const totalText = total === undefined ? null : itemsText(total);
  return (
    <SectionCard
      id={id}
      title={COLLECT_TITLE}
      bar
      {...(fold
        ? { fold: { count: totalText } }
        : { action: totalText === null ? undefined : <span>{totalText}</span> })}
    >
      <ul className={cx(styles.list, songs !== undefined && styles.five)}>
        {COLLECT_TILES.map(({ kind, name }) => (
          <CollectTile
            key={kind}
            kind={kind}
            name={name}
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
