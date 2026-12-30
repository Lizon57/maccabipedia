"use client";

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { CheckIcon } from "@/components/shell/icons";
import { useSlide } from "@/components/ui/hooks/use-slide";
import { SiteLink } from "@/components/ui/links/site-link";
import type { ShortChoices } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  GAME_FILTERS,
  type GameFilter,
  type GamesFilters,
  gamesSearchPath,
  type NamedFilter,
  SHORT_FILTERS,
  type ShortFilter,
} from "@/lib/games-search/address";
import { changedGames, choicesAddress, emptyFilters, SIBLING } from "@/lib/games-search/filters";
import {
  ADD_LABEL,
  ALL_GAMES,
  addWord,
  BOX_LABEL,
  CLEAR,
  CLOSE_CHOICES,
  choiceLabel,
  findLabel,
  MORE_WORDS,
  OFFICIAL_ONLY,
  OFFICIAL_WORD,
  questionOf,
  SPORT_QUESTION,
  sentenceParts,
  TAKE_OFF,
  WITH_FRIENDLIES,
} from "@/lib/games-search/words";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import { LongChoices, type PillModel, Pills } from "./choices";
import styles from "./search-box.module.css";
import { useSearch } from "./search-context";

/** A box of choices: the branch, or a filter; `competition` holds the kinds too. */
type BoxName = "sport" | Exclude<GameFilter, "kind">;

const boxOf = (name: GameFilter | "sport"): BoxName => (name === "kind" ? "competition" : name);

/** The "+" words on the line, and those "עוד" opens. */
const ON_LINE = ["opponent", "competition", "place", "result", "season"] as const;
const BEHIND_MORE = ["stage", "decade", "venue", "coach", "margin"] as const;

/** Chosen: its word is in the sentence, not on the line. */
const isChosen = (filters: GamesFilters, name: Exclude<BoxName, "sport">) =>
  filters[name] !== "" || (name === "competition" && filters.kind !== "");

const Plus = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M12 6v12M6 12h12" />
  </svg>
);

const Chevron = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M7 10l5 5 5-5" />
  </svg>
);

/** The search as a sentence that says only what is chosen (T13): a chosen part is a blue word that
 * opens its choices in the box, one question at a time; the "+" words add the others. */
export function SearchBox({ choices }: { choices: ShortChoices }) {
  const { filters, names, choose } = useSearch();
  const [open, setOpen] = useState<BoxName | null>(null);
  // The box keeps what it showed while it slides shut.
  const [last, setLast] = useState<BoxName>("sport");
  const [more, setMore] = useState(false);
  const [box, onPress] = useSlide(open !== null, { display: "flex" });
  /** The choices as they were, drawn until the box has slid shut; kept as drawn, they ask for
   * nothing new. */
  const [leaving, setLeaving] = useState<ReactNode>(null);
  const frame = useRef<HTMLElement>(null);
  /** Where the focus goes once the box has drawn what a press left. */
  const [focus, setFocus] = useState<BoxName | "box" | null>(null);

  useEffect(() => {
    if (focus === null) return;
    setFocus(null);
    const target =
      focus === "box"
        ? box.current
        : (frame.current?.querySelector<HTMLElement>(`[data-opens="${focus}"]`) ?? frame.current);
    target?.focus({ preventScroll: true });
  }, [focus, box]);

  useEffect(() => {
    if (leaving === null) return;
    let live = true;
    const slides = box.current?.getAnimations() ?? [];
    Promise.allSettled(slides.map((slide) => slide.finished)).then(() => live && setLeaving(null));
    return () => {
      live = false;
    };
  }, [leaving, box]);

  function toggle(name: BoxName, event: MouseEvent) {
    // only a press that opens or shuts the box slides it
    if (open === null || open === name) onPress(event);
    if (open === name) {
      setLeaving(body(name));
      setOpen(null);
      return;
    }
    setOpen(name);
    setLast(name);
    // A press by the keyboard moves into the choices, which stand after the whole line.
    if (event.detail === 0) setFocus("box");
  }

  function close(name: BoxName) {
    setOpen(null);
    setFocus(name);
  }

  /** A filter taken off gets its "+" word back, to hold the focus: also one behind "עוד". */
  function showPlus(name: BoxName) {
    if ((BEHIND_MORE as readonly string[]).includes(name)) setMore(true);
  }

  function onEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || open === null) return;
    event.preventDefault();
    close(open);
  }

  function pick(name: GameFilter, pill: PillModel) {
    const value = pill.on ? "" : pill.value;
    choose({ [name]: value }, { [name]: value === "" ? null : pill.label });
    if (value === "") showPlus(boxOf(name));
    close(boxOf(name));
  }

  /** The values of a short filter, with their counts. */
  const short = (name: ShortFilter): PillModel[] =>
    choices[name]
      // A radius game, and a draw outside football, is offered only where one is left.
      .filter(
        ({ value, games }) =>
          value === filters[name] ||
          games > 0 ||
          !(value === "radius" || (value === "draw" && filters.sport !== "football")),
      )
      .map(({ value, games }) => ({
        value,
        games,
        label: choiceLabel(name, value, filters.sport),
        on: filters[name] === value,
      }));

  const long = (name: NamedFilter) => (
    <LongChoices
      key={`${filters.sport}-${name}`}
      address={choicesAddress(filters, name)}
      chosen={filters[name]}
      find={name === "season" ? null : findLabel(name, filters.sport)}
      onPick={(pill) => pick(name, pill)}
    />
  );

  function body(name: BoxName) {
    switch (name) {
      case "sport":
        return (
          <Pills
            pills={SPORTS.map((sport) => ({
              value: sport,
              label: SPORT_LABEL[sport],
              games: null,
              on: filters.sport === sport,
            }))}
            onPick={(pill) => {
              choose({ sport: pill.value as GamesFilters["sport"] });
              close("sport");
            }}
          />
        );
      case "competition":
        return (
          <>
            <Pills pills={short("kind")} onPick={(pill) => pick("kind", pill)} />
            {long("competition")}
          </>
        );
      case "opponent":
      case "season":
      case "venue":
      case "coach":
        return long(name);
      default:
        return <Pills pills={short(name)} onPick={(pill) => pick(name, pill)} />;
    }
  }

  const shownName = open ?? last;
  const title = shownName === "sport" ? SPORT_QUESTION : questionOf(shownName, filters.sport);
  const taken = shownName !== "sport" && isChosen(filters, shownName);
  const chosen = GAME_FILTERS.some((name) => filters[name] !== "") || filters.official !== "";

  const plus = (name: Exclude<BoxName, "sport">) =>
    isChosen(filters, name) ? null : (
      <button
        key={name}
        type="button"
        className={cx(styles.plus, open === name && styles.open)}
        data-opens={name}
        aria-expanded={open === name}
        onClick={(event) => toggle(name, event)}
      >
        <Plus />
        {addWord(name, filters.sport)}
      </button>
    );

  return (
    <section
      ref={frame}
      tabIndex={-1}
      className={styles.box}
      aria-label={BOX_LABEL}
      onKeyDown={onEscape}
    >
      <p className={styles.sentence}>
        <span>{ALL_GAMES}</span>
        {filters.official === "" && <span> {OFFICIAL_WORD}</span>}
        {sentenceParts(filters, names).map((part) => {
          const name = boxOf(part.name as GameFilter);
          return (
            <span key={part.name} className={styles.part}>
              {" "}
              <span className={part.before === "" ? undefined : styles.joined}>
                {part.before !== "" && <span>{part.before} </span>}
                <button
                  type="button"
                  className={cx(styles.word, open === name && styles.open)}
                  data-opens={name}
                  aria-expanded={open === name}
                  onClick={(event) => toggle(name, event)}
                >
                  <span>
                    <bdi>{part.word}</bdi>
                    <Chevron />
                  </span>
                </button>
              </span>
            </span>
          );
        })}
      </p>
      {/* biome-ignore lint/a11y/useSemanticElements: buttons, not the fields of a form */}
      <div className={styles.add} role="group" aria-label={ADD_LABEL}>
        {ON_LINE.map(plus)}
        {more ? (
          BEHIND_MORE.map(plus)
        ) : BEHIND_MORE.some((name) => !isChosen(filters, name)) ? (
          <button
            type="button"
            className={styles.plus}
            aria-expanded={false}
            onClick={(event) => {
              setMore(true);
              if (event.detail === 0)
                setFocus(BEHIND_MORE.find((n) => !isChosen(filters, n)) ?? null);
            }}
          >
            <Plus />
            {MORE_WORDS}
          </button>
        ) : null}
        <button
          type="button"
          className={styles.official}
          aria-pressed={filters.official === ""}
          onClick={() => choose({ official: filters.official === "" ? "all" : "" })}
        >
          <span className={styles.check} aria-hidden="true">
            <CheckIcon size={14} />
          </span>
          {OFFICIAL_ONLY}
        </button>
        {chosen && (
          <button
            type="button"
            className={styles.text}
            onClick={() => {
              const { sport, sort } = filters;
              choose({ ...emptyFilters(sport), sort });
              setOpen(null);
              // the picker is shut and "ניקוי" goes: the branch's word takes the focus
              setFocus("sport");
            }}
          >
            {CLEAR}
          </button>
        )}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: buttons, not the fields of a form */}
      <div
        ref={box}
        tabIndex={-1}
        role="group"
        aria-label={title}
        className={cx(styles.picker, open === null && styles.shut)}
      >
        <div className={styles.panel}>
          <div className={styles.head}>
            <p className={styles.question}>{title}</p>
            {taken && (
              <button
                type="button"
                className={styles.text}
                onClick={() => {
                  const name = shownName as Exclude<BoxName, "sport">;
                  const other = name === "competition" ? SIBLING[name] : undefined;
                  choose({ [name]: "", ...(other && { [other]: "" }) });
                  showPlus(name);
                  close(name);
                }}
              >
                {TAKE_OFF}
              </button>
            )}
            <button
              type="button"
              className={styles.close}
              aria-label={CLOSE_CHOICES}
              onClick={() => close(shownName)}
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          {open === null ? leaving : body(open)}
        </div>
      </div>
      <NoScript filters={filters} choices={choices} />
    </section>
  );
}

/** Without scripts the short filters open as `<details>` and their choices are links. */
function NoScript({ filters, choices }: { filters: GamesFilters; choices: ShortChoices }) {
  const link = (change: Partial<GamesFilters>) => gamesSearchPath(changedGames(filters, change));
  const short = (name: ShortFilter) => (
    <details key={name} name="games-short">
      <summary>{addWord(name === "kind" ? "competition" : name, filters.sport)}</summary>
      <ul>
        {filters[name] !== "" && (
          <li>
            <SiteLink href={link({ [name]: "" })}>{TAKE_OFF}</SiteLink>
          </li>
        )}
        {choices[name]
          .filter(({ games }) => games > 0)
          .map(({ value, games }) => (
            <li key={value}>
              <SiteLink href={link({ [name]: value })}>
                {choiceLabel(name, value, filters.sport)} <small>{formatNumber(games)}</small>
              </SiteLink>
            </li>
          ))}
      </ul>
    </details>
  );
  const behind: readonly ShortFilter[] = ["stage", "decade", "margin"];
  return (
    <noscript>
      <div className={styles.plain}>
        <details name="games-short">
          <summary>{SPORT_QUESTION}</summary>
          <ul>
            {SPORTS.map((sport) => (
              <li key={sport}>
                <SiteLink href={link({ sport })}>{SPORT_LABEL[sport]}</SiteLink>
              </li>
            ))}
          </ul>
        </details>
        {SHORT_FILTERS.filter((name) => !behind.includes(name)).map(short)}
        <details>
          <summary>{MORE_WORDS}</summary>
          <div className={styles.plain}>{behind.map(short)}</div>
        </details>
        <SiteLink href={link({ official: filters.official === "" ? "all" : "" })}>
          {filters.official === "" ? WITH_FRIENDLIES : OFFICIAL_ONLY}
        </SiteLink>
        <SiteLink href={gamesSearchPath({ sport: filters.sport })}>{CLEAR}</SiteLink>
      </div>
    </noscript>
  );
}
