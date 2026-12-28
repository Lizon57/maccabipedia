import { LogoArt } from "./logo-art";
import styles from "./logo-loader.module.css";

/** The logo of the loaders: pale, filling with its colours over and over. It takes the width of its
 * box. Decorative; the loader's words say what is going on. */
export function LogoLoader() {
  return (
    <div className={styles.loader}>
      <LogoArt tone="pale" />
      <LogoArt tone="full" className={styles.fill} />
    </div>
  );
}
