"use client";

import type { MouseEvent } from "react";
import { CloseIcon } from "@/components/shell/icons";
import { DropList, SortIcon } from "@/components/ui/drop-list";
import { SiteLink } from "@/components/ui/links/site-link";
import { FILTER_CHOSEN, FILTER_CLEAR_ALL, FILTER_SORT, filterOffText } from "@/lib/labels";
import { useFilterChange } from "./filter-panel";
import styles from "./list-head.module.css";

const FOUND = "filter-found";
const SORT = "filter-sort";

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
  const { chosen, hrefOf, press, clear } = useFilterChange();
  /** A chip goes away with its choice: the focus moves to the count. */
  const off = (event: MouseEvent, taken: boolean) => {
    if (taken && event.currentTarget.contains(document.activeElement)) {
      document.getElementById(FOUND)?.focus({ preventScroll: true });
    }
  };
  const sort = chosen.sort ?? "";
  const orders = sorts.map(({ value, label }) => ({
    value,
    label,
    current: value === sort,
    href: hrefOf({ sort: value }),
  }));
  return (
    <div className={styles.head}>
      <div className={styles.line}>
        <p id={FOUND} role="status" tabIndex={-1} className={styles.found}>
          {found}
        </p>
        <DropList
          id={SORT}
          label={FILTER_SORT}
          value={orders.find((order) => order.current)?.label ?? ""}
          icon={<SortIcon />}
          choices={orders}
          onPress={(order, event) => press(event, () => ({ sort: order.value }))}
        />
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
                <CloseIcon size={14} />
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
