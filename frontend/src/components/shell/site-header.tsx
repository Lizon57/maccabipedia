import { SiteLink } from "@/components/ui/links/site-link";
import type { MenuModel } from "@/lib/nav";
import { HeaderFrame } from "./header-frame";
import { SearchButton, SearchForm } from "./search-box";
import styles from "./site-header.module.css";
import { SiteNav } from "./site-nav";
import { SiteSymbol } from "./site-symbol";
import { SportChips } from "./sport-chips";

/** One DOM for both layouts: the grid in the CSS places every part. On a scrolled phone the logo
 * takes the place of the symbol, the site's name and the chips; one of the two links always shows. */
export function SiteHeader({ menu }: { menu: MenuModel }) {
  return (
    <HeaderFrame className={styles.header}>
      <SiteLink href="/" aria-label="מכביפדיה, לעמוד הראשי" className={styles.disc}>
        <SiteSymbol />
      </SiteLink>
      <SiteLink href="/" aria-label="מכביפדיה, לעמוד הראשי" className={styles.logo}>
        {/* biome-ignore lint/performance/noImgElement: D21, no next/image */}
        <img src="/maccabipedia-logo.webp" alt="" width={300} height={144} />
      </SiteLink>
      <span className={styles.title}>מכביפדיה</span>
      <SportChips className={styles.chips} />
      <SearchForm className={styles["search-form"]} />
      <SearchButton className={styles["search-button"]} />
      <SiteNav menu={menu} buttonClassName={styles["menu-button"]} navClassName={styles.nav} />
    </HeaderFrame>
  );
}
