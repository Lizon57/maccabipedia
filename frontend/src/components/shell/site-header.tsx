import Link from "next/link";
import type { Menu } from "@/lib/nav";
import { SearchButton, SearchForm } from "./search-box";
import styles from "./site-header.module.css";
import { SiteNav } from "./site-nav";
import { SiteSymbol } from "./site-symbol";
import { SportChips } from "./sport-chips";

/** One DOM for both layouts: the grid in the CSS places every part. */
export function SiteHeader({ menu }: { menu: Menu }) {
  return (
    <header className={styles.header}>
      <Link href="/" aria-label="מכביפדיה, לעמוד הראשי" className={styles.disc}>
        <SiteSymbol />
      </Link>
      <span className={styles.title}>מכביפדיה</span>
      <SportChips className={styles.chips} />
      <SearchForm className={styles["search-form"]} />
      <SearchButton className={styles["search-button"]} />
      <SiteNav menu={menu} buttonClassName={styles["menu-button"]} navClassName={styles.nav} />
    </header>
  );
}
