import type { ComponentProps, MouseEvent } from "react";
import { CloseIcon, SearchIcon } from "@/components/shell/icons";
import { cx } from "@/lib/cx";
import { SEARCH_CLEAR_LABEL } from "@/lib/labels";
import styles from "./search-field.module.css";

type Props = Omit<ComponentProps<"input">, "type" | "className" | "value"> & {
  /** `blue`: a page's main search, the lens on a blue block. `thin`: the search inside a list. */
  tone?: "blue" | "thin";
  /** Its accessible name, shown in the empty field too. */
  label: string;
  value: string;
  /** The × was pressed: empty the value. The focus is back in the field. */
  onClear: () => void;
  /** The field's place in its page; its height is `--search-size`. */
  className?: string;
};

/** The one search field (T145): a lens, the text and our own × that clears it, which a page
 * without scripts does not show. */
export function SearchField({ tone = "blue", label, onClear, className, ...input }: Props) {
  function clear(event: MouseEvent<HTMLButtonElement>) {
    const field = event.currentTarget.previousElementSibling;
    if (field instanceof HTMLInputElement) field.focus();
    onClear();
  }

  return (
    <div className={cx(styles.field, tone === "blue" ? styles.blue : styles.thin, className)}>
      <span className={styles.lens}>
        <SearchIcon size={22} />
      </span>
      <input
        {...input}
        type="search"
        aria-label={label}
        placeholder={input.placeholder ?? label}
        autoComplete="off"
        className={styles.input}
      />
      {input.value !== "" && (
        <button
          type="button"
          onClick={clear}
          aria-label={SEARCH_CLEAR_LABEL}
          className={styles.clear}
        >
          <CloseIcon size={18} />
        </button>
      )}
    </div>
  );
}
