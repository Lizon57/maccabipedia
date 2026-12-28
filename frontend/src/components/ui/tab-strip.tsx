import styles from "./tab-strip.module.css";

/** The classes of the framed tab strip: the list and each tab. A tab is open by its
 * `aria-current="page"` (a link) or `aria-selected` (a button). */
export const tabStrip = { list: styles.list, tab: styles.tab };
