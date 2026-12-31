import styles from "./sheet.module.css";

/** The class of a part of the sheet (`sheet.module.css`), for a component with a stylesheet of its own.
 * `composes` in the legend, which nearly every page has, put 3.7 KB on the players pages by how Next
 * groups the files (T169, D211). */
export function sheet(part: "over" | "scrim" | "sheet" | "title" | "close"): string | undefined {
  return styles[part];
}
