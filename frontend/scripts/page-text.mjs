// What the page checks share: a page named on the command line, and the size of its HTML.
import { gzipSync } from "node:zlib";

/** The path of a page argument: `home` is /, and no first slash is needed. Throws on anything else. */
export function pagePath(arg) {
  if (/^(-|[A-Za-z]:)/.test(arg)) {
    // Git Bash turns "/players/12" into "C:/Program Files/Git/players/12".
    const hint = arg.startsWith("-") ? "" : " (in Git Bash leave out the first slash)";
    throw new Error(`not a page path or an option: ${arg}${hint}`);
  }
  return arg === "home" ? "/" : `/${arg.replace(/^\//, "")}`;
}

/** The size of a page's HTML once gzipped, in KB (1 KB = 1024 bytes), to one decimal. */
export function gzipKb(html) {
  return Math.round((gzipSync(Buffer.from(html, "utf8")).length / 1024) * 10) / 10;
}
