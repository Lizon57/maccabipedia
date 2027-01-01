"use client";

import { Fragment, type MouseEvent, useRef, useState } from "react";
import { DropList } from "@/components/ui/drop-list";
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { isModified } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { SearchField } from "@/components/ui/search-field";
import { type BrowseFilters, type ChipGroup, FIRST_SHOWN, type ListData } from "@/lib/browse";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import styles from "./filter-box.module.css";

export type BoxProps<F extends BrowseFilters> = {
  /** The portal's name in the lists' ids. */
  id: string;
  /** Where the form goes without scripts. */
  action: string;
  /** Null: nothing to search, and no form. */
  search: { label: string; placeholder: string } | null;
  filters: F;
  /** The address of a state of the filters. */
  hrefOf: (filters: F) => string;
  lists: readonly ListData[];
  groups: readonly ChipGroup[];
  /** The filters after a change, where a portal has a rule of its own: one filter that drops
   * another. The results are shown from the start. */
  changed?: (last: F, change: Partial<F>) => F;
};

const fromStart = <F extends BrowseFilters>(last: F, change: Partial<F>): F => ({
  ...last,
  ...change,
  show: FIRST_SHOWN,
});

/** A list's or a chip group's filter; null when nothing is chosen. */
const filterOf = (filters: object, name: string) =>
  (filters as Record<string, string | null>)[name] ?? null;

/** The search box, the lists and the chips over the banner's edge: a portal's first filter, made to
 * be replaced alone. It is given the filters, the options and the counts, and only changes the
 * address; nothing else on the page talks to it. A GET form to `action`: without scripts the
 * "חיפוש" button, the lists and the chips (links) all work. Choosing from a list or a chip takes a
 * step in the history; typing replaces the address and does not scroll. */
export function FilterBox<F extends BrowseFilters>({
  id,
  action,
  search: field,
  filters,
  hrefOf,
  lists,
  groups,
  changed = fromStart,
}: BoxProps<F>) {
  const pickedOf = (of: F) =>
    Object.fromEntries(lists.map(({ name }) => [name, filterOf(of, name) ?? ""]));
  const [picked, setPicked] = useState(() => pickedOf(filters));
  const { requested, text, type, search, choose } = useAddressFilters<F>({
    filters,
    hrefOf,
    changed,
    onArrive: (arrived) => setPicked(pickedOf(arrived)),
    resultsId: "results",
  });

  // The chip that was cleared from focus and is no longer a link: the focus goes to its text.
  const refocus = useRef<string | null>(null);

  const one = (name: string, value: string | null) => ({ [name]: value }) as Partial<F>;

  /** One chip: a link; at 0 (and not the chosen one, which clears) plain text that cannot be
   * pressed, as it would lead to an empty list. */
  function chipLink(name: string, { value, label, count }: ChipGroup["chips"][number]) {
    const key = `${name}:${value}`;
    const chosen = filterOf(filters, name) === value;
    const body = (
      <>
        {label} <small>{formatNumber(count)}</small>
      </>
    );
    if (count === 0 && !chosen) {
      return (
        <span
          key={value}
          tabIndex={-1}
          ref={(node) => {
            if (node === null || refocus.current !== key) return;
            refocus.current = null;
            // Only when the focus was lost with the link: a reader who moved on keeps the place.
            if (document.activeElement === document.body) node.focus({ preventScroll: true });
          }}
          className={cx(styles.chip, styles.off)}
        >
          {body}
        </span>
      );
    }
    return (
      <SiteLink
        key={value}
        href={hrefOf(changed(filters, one(name, chosen ? null : value)))}
        onClick={(event) => {
          const losesLink = count === 0 && event.currentTarget === document.activeElement;
          const change = one(name, filterOf(requested.current, name) === value ? null : value);
          if (press(event, change) && losesLink) refocus.current = key;
        }}
        scroll={false}
        aria-current={chosen ? "true" : undefined}
        className={styles.chip}
      >
        {body}
      </SiteLink>
    );
  }
  // A plain click is taken here, from what was asked last; a new tab or a modified click keeps the link.
  function press(event: MouseEvent, change: Partial<F>): boolean {
    if (isModified(event)) return false;
    event.preventDefault();
    choose(change);
    return true;
  }

  /** One list: every row a link to the same filters with its value. */
  function list({ name, label, all, options }: ListData) {
    const shown = picked[name] ?? "";
    const choices = [{ value: "", label: all }, ...options].map((option) => ({
      ...option,
      href: hrefOf(changed(filters, one(name, option.value || null))),
      current: option.value === shown,
    }));
    return (
      <DropList
        key={name}
        id={`${id}-${name}`}
        label={label}
        value={options.find((option) => option.value === shown)?.label ?? all}
        choices={choices}
        on={shown !== ""}
        className={styles.drop}
        onPress={(choice, event) => {
          event.preventDefault();
          setPicked((last) => ({ ...last, [name]: choice.value }));
          choose(one(name, choice.value || null));
        }}
      />
    );
  }

  return (
    <search className={styles.tools} aria-label="חיפוש וסינון">
      {(field !== null || lists.length > 0) && (
        <div className={styles.line}>
          {/* The lists stand outside the form: Enter in a list's own search is not the form's. */}
          {field !== null && (
            <form method="get" action={action} onSubmit={search} className={styles.form}>
              <SearchField
                name="q"
                label={field.label}
                placeholder={field.placeholder}
                value={text}
                onChange={type}
                onClear={() => choose({ q: "" } as Partial<F>)}
                className={styles.find}
              />
              {[...groups, ...lists].map(({ name }) => {
                const value = filterOf(filters, name);
                return (
                  value !== null && <input key={name} type="hidden" name={name} value={value} />
                );
              })}
              <button type="submit" className={cx(pill("accent"), styles.submit)}>
                חיפוש
              </button>
            </form>
          )}
          {lists.map(list)}
        </div>
      )}
      <div className={styles.line}>
        {groups.map(({ name, legend, chips }, at) => (
          <Fragment key={name}>
            {at > 0 && <span className={styles.sep} aria-hidden="true" />}
            <fieldset className={styles.chips}>
              <legend className="sr-only">{legend}</legend>
              {chips.map((chip) => chipLink(name, chip))}
            </fieldset>
          </Fragment>
        ))}
      </div>
    </search>
  );
}
