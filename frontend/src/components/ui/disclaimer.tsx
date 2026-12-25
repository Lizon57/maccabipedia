import { DISCLAIMER } from "@/lib/labels";
import styles from "./disclaimer.module.css";

/** The wiki's disclaimer for the songs: the song page and the portal show this one copy. */
export function Disclaimer() {
  return (
    <p className={styles.disclaimer}>
      <b className={styles.title}>{DISCLAIMER.title}</b>
      {DISCLAIMER.before}
      <strong>{DISCLAIMER.strong}</strong>
      {DISCLAIMER.after}
    </p>
  );
}
