import { SearchIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import styles from "./search-box.module.css";

const SOON = "החיפוש יהיה זמין בקרוב";

/** Desktop search: shown, greyed, unusable until the search task turns it on. */
export function SearchForm({ className }: { className?: string }) {
  return (
    <search className={className}>
      <form className={styles.form} aria-describedby="search-soon">
        <label htmlFor="site-search" className="sr-only">
          חיפוש
        </label>
        <input
          id="site-search"
          type="search"
          disabled
          placeholder="שחקן, עונה, יריבה…"
          className={styles.input}
        />
        <button type="submit" disabled className={styles.submit}>
          חיפוש
        </button>
        <span id="search-soon" className="sr-only">
          {SOON}
        </span>
      </form>
    </search>
  );
}

/** Phone search: a disabled icon button (not focusable). */
export function SearchButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      disabled
      aria-label={`חיפוש. ${SOON}`}
      className={cx(styles["icon-button"], className)}
    >
      <SearchIcon />
    </button>
  );
}
