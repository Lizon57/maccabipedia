"use client";

import { type MouseEvent, useRef, useState } from "react";
import { DropList } from "@/components/ui/drop-list";
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { isModified } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { SearchField } from "@/components/ui/search-field";
import type { SongKindName, Sport } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { paths } from "@/lib/routes";
import {
  FIRST_SHOWN,
  type Filters,
  KIND_CHIP_LABEL,
  KINDS,
  withFilters,
} from "@/lib/songs/filters";
import type { SeasonOption, SongCounts } from "@/lib/songs/select";
import styles from "./filter-box.module.css";

type Props = {
  filters: Filters;
  counts: SongCounts;
  seasons: readonly SeasonOption[];
  organisations: readonly string[];
};

/** The search box, the lists and the chips over the banner's edge: the portal's first filter, made
 * to be replaced alone. It is given the filters, the options and the counts, and only changes the
 * address; nothing else on the page talks to it. A GET form to `/songs#results`: without scripts
 * the "חיפוש" button, the lists and the chips (links) all work. Choosing from a list or a chip
 * takes a step in the history; typing replaces the address and does not scroll. */
export function FilterBox({ filters, counts, seasons, organisations }: Props) {
  const [season, setSeason] = useState(filters.season ?? "");
  const [org, setOrg] = useState(filters.org ?? "");
  const { requested, text, type, search, choose } = useAddressFilters<Filters>({
    filters,
    hrefOf: paths.songs,
    changed: (last, change) => ({ ...last, ...change, show: FIRST_SHOWN }),
    onArrive: (arrived) => {
      setSeason(arrived.season ?? "");
      setOrg(arrived.org ?? "");
    },
    resultsId: "results",
  });

  // The chip that was cleared from focus and is no longer a link: the focus goes to its text.
  const refocus = useRef<string | null>(null);

  const chip = (kind: SongKindName | null, sport: Sport | null): Partial<Filters> => ({
    ...(kind === null ? {} : { kind: requested.current.kind === kind ? null : kind }),
    ...(sport === null ? {} : { sport: requested.current.sport === sport ? null : sport }),
  });
  const chipHref = (kind: SongKindName | null, sport: Sport | null) =>
    paths.songs(
      withFilters(filters, {
        show: FIRST_SHOWN,
        ...(kind === null ? {} : { kind: filters.kind === kind ? null : kind }),
        ...(sport === null ? {} : { sport: filters.sport === sport ? null : sport }),
      }),
    );
  /** One chip: a link; at 0 (and not the chosen one, which clears) plain text that cannot be
   * pressed, as it would lead to an empty list. */
  function chipLink(
    key: string,
    label: string,
    count: number,
    chosen: boolean,
    href: string,
    change: () => Partial<Filters>,
  ) {
    const body = (
      <>
        {label} <small>{count}</small>
      </>
    );
    if (count === 0 && !chosen) {
      return (
        <span
          key={key}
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
        key={key}
        href={href}
        onClick={(event) => {
          const losesLink = count === 0 && event.currentTarget === document.activeElement;
          if (press(event, change()) && losesLink) refocus.current = key;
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
  function press(event: MouseEvent, change: Partial<Filters>): boolean {
    if (isModified(event)) return false;
    event.preventDefault();
    choose(change);
    return true;
  }

  /** One of the two lists: every row a link to the same filters with its value. */
  function list(
    name: "season" | "org",
    label: string,
    all: string,
    shown: string,
    options: readonly SeasonOption[],
    show: (value: string) => void,
  ) {
    const choices = [{ value: "", label: all }, ...options].map((option) => ({
      ...option,
      href: paths.songs(withFilters(filters, { show: FIRST_SHOWN, [name]: option.value || null })),
      current: option.value === shown,
    }));
    return (
      <DropList
        id={`songs-${name}`}
        label={label}
        value={options.find((option) => option.value === shown)?.label ?? all}
        choices={choices}
        on={shown !== ""}
        className={styles.drop}
        onPress={(choice, event) => {
          event.preventDefault();
          show(choice.value);
          choose({ [name]: choice.value || null });
        }}
      />
    );
  }

  return (
    <search className={styles.tools} aria-label="חיפוש וסינון">
      <div className={styles.line}>
        {/* The lists stand outside the form: Enter in a list's own search is not the form's. */}
        <form method="get" action="/songs#results" onSubmit={search} className={styles.form}>
          <SearchField
            name="q"
            label="חיפוש שיר"
            placeholder="שם השיר, המנגינה או הזמר"
            value={text}
            onChange={type}
            onClear={() => choose({ q: "" })}
            className={styles.find}
          />
          {(["kind", "sport", "season", "org"] as const).map(
            (name) =>
              filters[name] !== null && (
                <input key={name} type="hidden" name={name} value={filters[name]} />
              ),
          )}
          <button type="submit" className={cx(pill("accent"), styles.submit)}>
            חיפוש
          </button>
        </form>
        {list("season", "עונה", "כל העונות", season, seasons, setSeason)}
        {list(
          "org",
          "ארגון",
          "כל הארגונים",
          org,
          organisations.map((name) => ({ value: name, label: name })),
          setOrg,
        )}
      </div>
      <div className={styles.line}>
        <fieldset className={styles.chips}>
          <legend className="sr-only">סוג השיר</legend>
          {KINDS.map((kind) =>
            chipLink(
              kind,
              KIND_CHIP_LABEL[kind],
              counts.kind[kind],
              filters.kind === kind,
              chipHref(kind, null),
              () => chip(kind, null),
            ),
          )}
        </fieldset>
        <span className={styles.sep} aria-hidden="true" />
        <fieldset className={styles.chips}>
          <legend className="sr-only">ענף</legend>
          {SPORTS.map((sport) =>
            chipLink(
              sport,
              SPORT_LABEL[sport],
              counts.sport[sport],
              filters.sport === sport,
              chipHref(null, sport),
              () => chip(null, sport),
            ),
          )}
        </fieldset>
      </div>
    </search>
  );
}
