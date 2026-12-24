import Link from "next/link";
import { ExternalLink } from "@/components/ui/external-link";
import { MaybeLink } from "@/components/ui/maybe-link";
import type { Piece } from "@/lib/song/model";
import styles from "./pieces.module.css";
import { Runs } from "./runs";

/** One piece of a fact on the hero (or of the same-tune line). A link we do not hold is plain
 * text, never "(בקרוב)"; only the organisation's other songs, which are planned, are muted. */
export function PieceView({ piece }: { piece: Piece }) {
  switch (piece.kind) {
    case "text":
      return <>{piece.text}</>;
    case "link":
      return piece.href === null ? (
        piece.text
      ) : (
        <Link href={piece.href} className={styles.link}>
          {piece.text}
        </Link>
      );
    case "external":
      return (
        <ExternalLink href={piece.href} className={styles.link}>
          {piece.text}
        </ExternalLink>
      );
    case "runs":
      return <Runs runs={piece.runs} linkClass={styles.link} />;
    case "soon":
      return <MaybeLink href={null}>{piece.text}</MaybeLink>;
    case "songs":
      return (
        <>
          {piece.label} <PieceList items={piece.items} />
        </>
      );
  }
}

/** Pieces joined with commas. */
export function PieceList({ items }: { items: readonly Piece[] }) {
  return (
    <>
      {items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
        <span key={index}>
          {index > 0 && ", "}
          <PieceView piece={item} />
        </span>
      ))}
    </>
  );
}
