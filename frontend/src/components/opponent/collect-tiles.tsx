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
  SOON,
} from "@/lib/labels";
import { COLLECT_ART } from "./collect-art";
import styles from "./collect-tiles.module.css";

/** What a group holds: the number of items, and the page that lists them. Until T57 nothing is passed. */
export type CollectItems = Partial<Record<CollectKind, { count: number; href?: string }>>;

type TileProps = {
  kind: CollectKind;
  name: string;
  /** The number of items of this group, when known: 0 is a number. Without it the tile says
   * "(בקרוב)" and is no link. */
  count?: number;
  /** Where the items are listed; a tile with items and an address is a link (never at 0). */
  href?: string;
};

/** One collectible group: its name, one tilted drawing, and the number of its items (T57 fills them in). */
export function CollectTile({ kind, name, count, href }: TileProps) {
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
          <span className={styles.word}>{itemsWord(count)}</span>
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

const HEADING = "opponent-collect";

/** "פריטי אספנות": one tile per group of collectibles. Until the collection exists (T57) every tile
 * says "(בקרוב)"; the total shows only when every group's count is known. */
export function CollectTiles({ items = {} }: { items?: CollectItems }) {
  const counts = COLLECT_TILES.map(({ kind }) => items[kind]?.count);
  const known = counts.filter((count): count is number => count !== undefined);
  const total =
    known.length === COLLECT_TILES.length
      ? known.reduce((sum, count) => sum + count, 0)
      : undefined;
  return (
    <SectionCard
      id={HEADING}
      title={COLLECT_TITLE}
      bar
      action={total === undefined ? undefined : <span>{itemsText(total)}</span>}
    >
      <ul className={styles.list}>
        {COLLECT_TILES.map(({ kind, name }) => (
          <CollectTile
            key={kind}
            kind={kind}
            name={name}
            count={items[kind]?.count}
            href={items[kind]?.href}
          />
        ))}
      </ul>
    </SectionCard>
  );
}
