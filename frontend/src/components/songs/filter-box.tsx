"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { pill } from "@/components/ui/pill";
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

/** How long after the last typed letter the address follows the text (ms). */
const TYPING_MS = 250;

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
  const router = useRouter();

  // What the box last asked for. The address answers late, so every new request is built from
  // this, never from the address on screen: two quick actions both count.
  const requested = useRef<Filters>(filters);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toResults = useRef(false);
  // True while a request of the box is on its way: the box is left alone until it has landed.
  const [running, start] = useTransition();
  const [text, setText] = useState(filters.q);
  const [season, setSeason] = useState(filters.season ?? "");
  const [org, setOrg] = useState(filters.org ?? "");

  const arrived = paths.songs(filters);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the address as a string is the trigger; `filters` is read as it stands
  useEffect(() => {
    if (running) return;
    if (toResults.current) {
      toResults.current = false;
      document.getElementById("results")?.scrollIntoView();
    }
    // Text still being typed, or our own answer: nothing to follow.
    if (timer.current !== null || arrived === paths.songs(requested.current)) return;
    // Back, or a link on the page: the box shows the address.
    requested.current = filters;
    setText(filters.q);
    setSeason(filters.season ?? "");
    setOrg(filters.org ?? "");
  }, [arrived, running]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  /** One request from the box, on top of the last one: true when it changed the address. */
  function ask(change: Partial<Filters>, how: "push" | "replace", scroll: boolean): boolean {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const next: Filters = { ...requested.current, ...change, show: FIRST_SHOWN };
    const href = paths.songs(next);
    if (href === paths.songs(requested.current)) return false;
    requested.current = next;
    start(() => {
      if (how === "push") router.push(href, { scroll });
      else router.replace(href, { scroll });
    });
    return true;
  }

  function type(event: ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value;
    setText(typed);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => ask({ q: typed.trim() }, "replace", false), TYPING_MS);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const changed = ask({ q: text.trim() }, "push", true);
    // Enter always brings the results into view: at once if nothing is on its way, else on landing.
    if (changed || running) toResults.current = true;
    else document.getElementById("results")?.scrollIntoView();
  }

  /** A list or a chip: the typed text goes along, the typing timer is dropped. */
  function choose(change: Partial<Filters>) {
    ask({ q: text.trim(), ...change }, "push", false);
  }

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
  // A plain click is taken here, from what was asked last; a new tab or a modified click keeps the link.
  function press(event: MouseEvent, change: Partial<Filters>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    choose(change);
  }

  return (
    <search className={styles.tools} aria-label="חיפוש וסינון">
      <form method="get" action="/songs#results" onSubmit={search} className={styles.form}>
        <div className={styles.line}>
          <div className={styles.find}>
            <svg
              aria-hidden="true"
              focusable="false"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              type="search"
              name="q"
              aria-label="חיפוש שיר"
              placeholder="שם השיר, המנגינה או הזמר"
              autoComplete="off"
              value={text}
              onChange={type}
              className={styles.input}
            />
          </div>
          <label className={styles.select}>
            עונה
            <select
              name="season"
              value={season}
              onChange={(event) => {
                setSeason(event.target.value);
                choose({ season: event.target.value || null });
              }}
            >
              <option value="">כל העונות</option>
              {seasons.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.select}>
            ארגון
            <select
              name="org"
              value={org}
              onChange={(event) => {
                setOrg(event.target.value);
                choose({ org: event.target.value || null });
              }}
            >
              <option value="">כל הארגונים</option>
              {organisations.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={cx(pill("accent"), styles.submit)}>
            חיפוש
          </button>
        </div>
        {filters.kind !== null && <input type="hidden" name="kind" value={filters.kind} />}
        {filters.sport !== null && <input type="hidden" name="sport" value={filters.sport} />}
      </form>
      <div className={styles.line}>
        <fieldset className={styles.chips}>
          <legend className="sr-only">סוג השיר</legend>
          {KINDS.map((kind) => (
            <Link
              key={kind}
              href={chipHref(kind, null)}
              onClick={(event) => press(event, chip(kind, null))}
              scroll={false}
              aria-current={filters.kind === kind ? "true" : undefined}
              className={styles.chip}
            >
              {KIND_CHIP_LABEL[kind]} <small>{counts.kind[kind]}</small>
            </Link>
          ))}
        </fieldset>
        <span className={styles.sep} aria-hidden="true" />
        <fieldset className={styles.chips}>
          <legend className="sr-only">ענף</legend>
          {SPORTS.map((sport) => (
            <Link
              key={sport}
              href={chipHref(null, sport)}
              onClick={(event) => press(event, chip(null, sport))}
              scroll={false}
              aria-current={filters.sport === sport ? "true" : undefined}
              className={styles.chip}
            >
              {SPORT_LABEL[sport]} <small>{counts.sport[sport]}</small>
            </Link>
          ))}
        </fieldset>
      </div>
    </search>
  );
}
