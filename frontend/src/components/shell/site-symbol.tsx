import styles from "./site-symbol.module.css";

/** The Maccabi symbol in a fixed square box; its size comes from `--symbol-size`, set by the
 *  header (desktop / phone). The file is `public/maccabi-symbol.svg`. */
export function SiteSymbol() {
  return (
    <span className={styles.box}>
      {/* biome-ignore lint/performance/noImgElement: D21, no next/image */}
      <img src="/maccabi-symbol.svg" alt="" className={styles.image} />
    </span>
  );
}
