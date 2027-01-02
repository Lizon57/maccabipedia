"use client";

import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { type Choice, ChoiceList, ChoiceRows } from "@/components/ui/choice-rows";
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { useCloseOnFocusOut } from "@/components/ui/hooks/use-close-on-focus-out";
import { CloseIcon } from "@/components/ui/icons";
import { isModified, scrollToList } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { SearchField } from "@/components/ui/search-field";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  FILTER_CLEAR,
  FILTER_CLOSE,
  FILTER_MORE,
  FILTER_REGION,
  FILTER_SUBMIT,
  FILTER_TITLE,
  filtersOnText,
} from "@/lib/labels";
import {
  type FilterFields,
  type FilterGroup,
  type FilterOption,
  type FilterPanelModel,
  filterAddress,
  type ListOption,
} from "@/lib/portal/filter-panel";
import styles from "./filter-panel.module.css";

const PANEL = "filter-panel";
const RESULTS = "filter-results";
const TITLE = "filter-title";

type Change = {
  /** What is chosen now, on screen or on its way. */
  chosen: FilterFields;
  /** The address of one change on top of it, for a choice that is a link. */
  hrefOf: (next: Partial<FilterFields>) => string;
  /** A press on a link that makes one change on top of the last one asked for, so two quick ones
   * both count; a new tab or a modified click keeps the link. True when it was taken. */
  press: (event: MouseEvent, next: () => Partial<FilterFields>) => boolean;
  /** Lets go of everything but the branch and the order. */
  clear: (event: MouseEvent) => boolean;
};

const ChangeContext = createContext<Change | null>(null);

/** For what stands over the list and changes it too (`ListHead`). */
export function useFilterChange(): Change {
  const change = useContext(ChangeContext);
  if (change === null) throw new Error("not inside a FilterPanel");
  return change;
}

/** A portal's list with its search and filters (T58), which stay on screen as the list goes by: a
 * column beside it where there is room, else one row with a button that opens the filters in a
 * sheet (the browser's popover: it opens without scripts too). It only changes the address. Every
 * choice is a link; the search is a GET form, sent without scripts by the "חיפוש" button. */
export function FilterPanel({ model, children }: { model: FilterPanelModel; children: ReactNode }) {
  const { path, fields, groups, more } = model;
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // What was pressed shows at once; the numbers follow with the list.
  const [chosen, setChosen] = useState<FilterFields>(fields);
  // Open at first when something in it is chosen; then only the reader opens and shuts it.
  const [moreOpen] = useState(() => more.some(({ key }) => fields[key] !== ""));

  const { requested, text, type, search, choose } = useAddressFilters<FilterFields>({
    filters: fields,
    hrefOf: (of) => filterAddress(path, of),
    changed: (last, change) => ({ ...last, ...change, show: "" }),
    onArrive: setChosen,
    resultsId: RESULTS,
    // A reader below the first card is brought back to it: he was in another list.
    onLand: () => scrollToList(RESULTS, true),
  });

  function change(next: Partial<FilterFields>) {
    setChosen((last) => ({ ...last, ...next }) as FilterFields);
    choose(next);
  }

  useCloseOnFocusOut(panel, opener);
  // Turned to where the column has room, the open sheet is over.
  useEffect(() => {
    const onResize = () => {
      const button = opener.current;
      if (button === null || getComputedStyle(button).display !== "none") return;
      if (panel.current?.matches(":popover-open")) panel.current.hidePopover();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function press(event: MouseEvent, next: () => Partial<FilterFields>): boolean {
    if (isModified(event)) return false;
    event.preventDefault();
    change(next());
    return true;
  }

  function clear(event: MouseEvent): boolean {
    const names = Object.keys(fields).filter((name) => !["sport", "tab", "sort"].includes(name));
    return press(event, () => Object.fromEntries(names.map((name) => [name, ""])));
  }

  const hrefOf = (next: Partial<FilterFields>) =>
    filterAddress(path, { ...chosen, show: "", ...next } as FilterFields);

  // The search is the form's own field, and a new search starts the list again.
  const kept = Object.entries(fields).filter(
    ([name, value]) => value !== "" && !["q", "show"].includes(name),
  );

  /** A press on a choice: the chosen one is let go of. */
  const pick = (key: string) => (choice: Choice, event: MouseEvent) => {
    press(event, () => ({ [key]: requested.current[key] === choice.value ? "" : choice.value }));
  };

  const choicesOf = (group: FilterGroup) => {
    const value = chosen[group.key];
    const options: (ListOption & Partial<FilterOption>)[] = group.options;
    const choices = options.map((option) => {
      const current = option.value === value;
      return {
        ...option,
        current,
        href: hrefOf({ [group.key]: current ? "" : option.value }),
        empty: option.empty === true && !current,
      };
    });
    if (group.look === "list") {
      return <ChoiceList choices={choices} onPress={pick(group.key)} />;
    }
    if (group.look === "options") {
      return <ChoiceRows choices={choices} onPress={pick(group.key)} />;
    }
    return (
      <ul className={styles.tiles}>
        {choices.map((choice) => (
          <li key={choice.value}>
            <SiteLink
              href={choice.href}
              scroll={false}
              aria-current={choice.current ? "true" : undefined}
              aria-disabled={choice.empty ? "true" : undefined}
              className={styles.tile}
              onClick={(event) => {
                if (choice.empty) event.preventDefault();
                else pick(group.key)(choice, event);
              }}
            >
              <b aria-hidden={choice.spoken !== undefined || undefined}>
                {choice.short ?? choice.value}
              </b>
              {choice.spoken !== undefined && <span className="sr-only">{choice.spoken}</span>}{" "}
              <small>{choice.count}</small>
            </SiteLink>
          </li>
        ))}
      </ul>
    );
  };

  const chosenOf = (group: FilterGroup) =>
    group.options.find((option) => option.value === chosen[group.key])?.label;

  // A group with a title opens and shuts; a long list starts shut and names its choice.
  const draw = (group: FilterGroup) => {
    if (group.label === null) {
      return (
        <div key={group.key} className={styles.group}>
          {choicesOf(group)}
        </div>
      );
    }
    return (
      <details key={group.key} open={group.look !== "list"} className={styles.group}>
        <summary className={styles.summary}>
          <b>{group.label}</b>
          <em>{chosenOf(group)}</em>
        </summary>
        <div className={styles.choices}>{choicesOf(group)}</div>
      </details>
    );
  };

  return (
    <div className={styles.frame}>
      <div className={styles.split}>
        <search aria-label={FILTER_REGION} className={styles.side}>
          <form method="get" action={`${path}#results`} onSubmit={search} className={styles.find}>
            {kept.map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <SearchField
              name="q"
              label={model.searchLabel}
              value={text}
              onChange={type}
              onClear={() => change({ q: "" })}
              className={styles.field}
            />
            <button ref={opener} type="button" popoverTarget={PANEL} className={styles.open}>
              {FILTER_TITLE}
              {model.on > 0 && (
                <b className={styles.number}>
                  {formatNumber(model.on)}
                  <span className="sr-only"> {filtersOnText(model.on)}</span>
                </b>
              )}
            </button>
            <button type="submit" className={cx(pill("accent"), styles.submit)}>
              {FILTER_SUBMIT}
            </button>
          </form>
          <div ref={panel} id={PANEL} popover="auto" className={styles.panel}>
            <button
              type="button"
              className={styles.scrim}
              popoverTarget={PANEL}
              popoverTargetAction="hide"
              tabIndex={-1}
              aria-hidden="true"
            />
            <div className={styles.box}>
              <div className={styles.head}>
                <h3 id={TITLE} tabIndex={-1} className={styles.title}>
                  {FILTER_TITLE}
                </h3>
                {model.clearHref !== null && (
                  <SiteLink
                    href={model.clearHref}
                    scroll={false}
                    onClick={(event) => {
                      // The link goes away with the choice: the focus moves to the title.
                      if (clear(event)) document.getElementById(TITLE)?.focus();
                    }}
                    className={styles.clear}
                  >
                    {FILTER_CLEAR}
                  </SiteLink>
                )}
                <button
                  type="button"
                  popoverTarget={PANEL}
                  popoverTargetAction="hide"
                  aria-label={FILTER_CLOSE}
                  className={styles.close}
                >
                  <CloseIcon size={22} />
                </button>
              </div>
              <div className={styles.body}>
                {groups.map(draw)}
                {more.length > 0 && (
                  <details open={moreOpen} className={cx(styles.group, styles.more)}>
                    <summary className={styles.summary}>
                      <b>{FILTER_MORE}</b>
                      <em>{more.flatMap((group) => chosenOf(group) ?? []).join(", ")}</em>
                    </summary>
                    {more.map(draw)}
                  </details>
                )}
              </div>
              <div className={styles.foot}>
                <button
                  type="button"
                  popoverTarget={PANEL}
                  popoverTargetAction="hide"
                  className={cx(pill("accent"), styles.done)}
                >
                  {model.done}
                </button>
              </div>
            </div>
          </div>
        </search>
        <div id={RESULTS} className={styles.results}>
          <ChangeContext value={{ chosen, hrefOf, press, clear }}>{children}</ChangeContext>
        </div>
      </div>
    </div>
  );
}
