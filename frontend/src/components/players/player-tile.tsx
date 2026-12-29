import type { ReactNode } from "react";
import { LatePhoto } from "@/components/ui/late-photo";
import { SiteLink } from "@/components/ui/links/site-link";
import { PlayerSilhouette } from "@/components/ui/player-icons";
import type { PlayerPhoto } from "@/lib/player/photo";
import styles from "./player-tile.module.css";

/** The class of a tile's name, which is blue when the tile is a link. */
export const tileName = styles.name;

/** A player of the portal: his photo, or a grey silhouette, then what the list says of him. The
 * photo is decorative, as the name stands beside it. The whole tile is the link; with no page it is
 * no link. */
export function PlayerTile({
  href,
  id,
  photo,
  children,
}: {
  href: string | null;
  /** The link's id, for a focus that moves to it. */
  id?: string;
  photo: PlayerPhoto | null;
  children: ReactNode;
}) {
  const body = (
    <>
      <span className={styles.photo}>
        {photo === null ? (
          <PlayerSilhouette className={styles.silhouette} />
        ) : (
          <LatePhoto src={photo.src} style={{ objectPosition: photo.position }} />
        )}
      </span>
      {children}
    </>
  );
  if (href === null) return <div className={styles.tile}>{body}</div>;
  return (
    <SiteLink id={id} href={href} className={styles.tile}>
      {body}
    </SiteLink>
  );
}
