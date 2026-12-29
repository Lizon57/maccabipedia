"use client";

import type { MouseEvent } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import { FILTER_CHOSEN, FILTER_CLEAR_ALL, FILTER_SORT, filterOffText } from "@/lib/labels";
import { FILTER_FORM, useFilterChange } from "./filter-panel";
import styles from "./list-head.module.css";

const FOUND = "filter-found";

type Props = {
  /** "38 יריבות". */
  found: string;
  /** The orders; the usual one's value is "". */
  sorts: readonly { value: string; label: string }[];
  /** `key`: the field it empties. */
  chips: readonly { key: string; label: string; href: string }[];
  clearHref: string | null;
};

/** What stands over the list a `FilterPanel` filters: how many were found, their order and what is
 * chosen, each choice a link that lets go of it. */
export function ListHead({ found, sorts, chips, clearHref }: Props) {
  const { chosen, change, press, clear } = useFilterChange();
  /** A chip goes away with its choice: the focus moves to the count. */
  const off = (event: MouseEvent, taken: boolean) => {
    if (taken && event.currentTarget.contains(document.activeElement)) {
      document.getElementById(FOUND)?.focus({ preventScroll: true });
    }
  };
  return (
    <div className={styles.head}>
      <div className={styles.line}>
        <p id={FOUND} role="status" tabIndex={-1} className={styles.found}>
          {found}
        </p>
        <label className={styles.sort}>
          {FILTER_SORT}
          <select
            name="sort"
            form={FILTER_FORM}
            value={chosen.sort ?? ""}
            onChange={(event) => change({ sort: event.target.value })}
          >
            {sorts.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {chips.length > 0 && (
        <ul aria-label={FILTER_CHOSEN} className={styles.chips}>
          {chips.map(({ key, label, href }) => (
            <li key={key}>
              <SiteLink
                href={href}
                scroll={false}
                onClick={(event) =>
                  off(
                    event,
                    press(event, () => ({ [key]: "" })),
                  )
                }
                className={styles.chip}
              >
                <span className="sr-only">{filterOffText(label)}</span>
                <span aria-hidden="true">{label}</span>
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </SiteLink>
            </li>
          ))}
          {clearHref !== null && (
            <li>
              <SiteLink
                href={clearHref}
                scroll={false}
                onClick={(event) => off(event, clear(event))}
                className={styles.clear}
              >
                {FILTER_CLEAR_ALL}
              </SiteLink>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
