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
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { isModified, scrollToList } from "@/components/ui/links/jump";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  FILTER_ALL,
  FILTER_CLEAR,
  FILTER_CLOSE,
  FILTER_REGION,
  FILTER_SUBMIT,
  FILTER_TITLE,
  filtersOnText,
} from "@/lib/labels";
import {
  type FilterFields,
  type FilterGroup,
  type FilterPanelModel,
  filterAddress,
} from "@/lib/portal/filter-panel";
import styles from "./filter-panel.module.css";

/** The form's id: a list that stands outside it, as the order's, joins it by this. */
export const FILTER_FORM = "filter-form";
const PANEL = "filter-panel";
const RESULTS = "filter-results";
const TITLE = "filter-title";

type Change = {
  /** What is chosen now, on screen or on its way. */
  chosen: FilterFields;
  /** One change on top of the last one asked for: two quick ones both count. */
  change: (next: Partial<FilterFields>) => void;
  /** The same for a link; a new tab or a modified click keeps the link. True when it was taken. */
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
 * column beside it where there is room, else one row with a button that opens the filters over the
 * whole screen (the browser's popover: it opens without scripts too). It only changes the address. A
 * GET form: without scripts the options are links and the lists are sent by the "חיפוש" button. */
export function FilterPanel({ model, children }: { model: FilterPanelModel; children: ReactNode }) {
  const { path, fields, groups } = model;
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // What was pressed shows at once; the numbers follow with the list.
  const [chosen, setChosen] = useState<FilterFields>(fields);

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

  useEffect(() => {
    const open = () => panel.current?.matches(":popover-open") === true;
    // Turned to where the column has room, the open screen is over.
    const onResize = () => {
      const button = opener.current;
      if (button === null || getComputedStyle(button).display !== "none") return;
      if (open()) panel.current?.hidePopover();
    };
    // Tab past its end leaves the open screen, which hides the page under it. Its button is no
    // way out: the browser gives it the focus back when the reader returns to the window.
    const onFocus = (event: FocusEvent) => {
      const { target } = event;
      if (target === opener.current || !(target instanceof Node)) return;
      if (open() && !panel.current?.contains(target)) {
        panel.current?.hidePopover();
      }
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);

  function press(event: MouseEvent, next: () => Partial<FilterFields>): boolean {
    if (isModified(event)) return false;
    event.preventDefault();
    change(next());
    return true;
  }

  function clear(event: MouseEvent): boolean {
    const names = ["q", ...groups.map((group) => group.key)];
    return press(event, () => Object.fromEntries(names.map((name) => [name, ""])));
  }

  const lists = new Set(groups.filter((group) => group.look === "list").map((group) => group.key));
  // The search, the lists and the order are the form's own fields.
  const kept = Object.entries(fields).filter(
    ([name, value]) => value !== "" && !["q", "sort", "show"].includes(name) && !lists.has(name),
  );

  const draw = (group: FilterGroup) => {
    if (group.look === "list") {
      const value = chosen[group.key] ?? "";
      return (
        <label key={group.key} className={cx(styles.group, styles.list)}>
          <b className={styles.name}>{group.label}</b>
          <select
            name={group.key}
            value={value}
            onChange={(event) => change({ [group.key]: event.target.value })}
            className={cx(styles.field, value !== "" && styles.on)}
          >
            <option value="">{FILTER_ALL}</option>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }
    return (
      <fieldset key={group.key} className={styles.group}>
        {group.label !== null && <legend className={styles.name}>{group.label}</legend>}
        {group.options.map((option) => {
          const current = chosen[group.key] === option.value;
          return (
            <SiteLink
              key={option.value}
              href={option.href}
              scroll={false}
              aria-current={current ? "true" : undefined}
              aria-disabled={option.empty ? "true" : undefined}
              className={styles.option}
              onClick={(event) => {
                if (option.empty) event.preventDefault();
                else {
                  press(event, () => ({
                    [group.key]: requested.current[group.key] === option.value ? "" : option.value,
                  }));
                }
              }}
            >
              {option.label} <small>{option.count}</small>
            </SiteLink>
          );
        })}
      </fieldset>
    );
  };

  return (
    <div className={styles.frame}>
      <div className={styles.split}>
        <search aria-label={FILTER_REGION} className={styles.side}>
          <form
            id={FILTER_FORM}
            method="get"
            action={`${path}#results`}
            onSubmit={search}
            className={styles.form}
          >
            {kept.map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <div className={styles.find}>
              <input
                type="search"
                name="q"
                aria-label={model.searchLabel}
                placeholder={model.searchLabel}
                autoComplete="off"
                value={text}
                onChange={type}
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
            </div>
            <div ref={panel} id={PANEL} popover="auto" className={styles.panel}>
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
                  <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              {groups.map(draw)}
              <div className={styles.foot}>
                <button
                  type="button"
                  popoverTarget={PANEL}
                  popoverTargetAction="hide"
                  className={cx(pill("accent"), styles.done)}
                >
                  {model.done}
                </button>
                <button type="submit" className={cx(pill("accent"), styles.submit)}>
                  {FILTER_SUBMIT}
                </button>
              </div>
            </div>
          </form>
        </search>
        <div id={RESULTS} className={styles.results}>
          <ChangeContext value={{ chosen, change, press, clear }}>{children}</ChangeContext>
        </div>
      </div>
    </div>
  );
}
