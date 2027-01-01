// A poster ground of a photograph (T54, T183): a song's still, a ticket.
import type { ReactNode } from "react";
import styles from "./photo-ground.module.css";

/** The picture fills the tile and is cut by it, its middle kept. */
export function PhotoGround({ children }: { children: ReactNode }) {
  return <span className={styles.photo}>{children}</span>;
}
