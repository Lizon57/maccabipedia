"use client";

import { type ReactNode, type Ref, useEffect, useRef, useSyncExternalStore } from "react";
import { cx } from "@/lib/cx";
import { useVisitState } from "./hooks/use-visit-state";
import styles from "./section-card.module.css";

type Props = {
  /** The heading's id; the section is labelled by it and the visit state is kept under it. */
  id: string;
  title: ReactNode;
  /** The window of the title's legend. With it the title is a button of its own (`LegendTitle`), so
   * the fold's button stands beside the `<h2>`, not around the title, and still covers the bar. */
  legend?: ReactNode;
  /** Shown beside the title while the section is closed; null for none. */
  count: string | null;
  /** The classes of the section and its heading, from `SectionCard`, so any look can fold. */
  sectionClass: string | undefined;
  titleClass: string | undefined;
  children: ReactNode;
};

const subscribe = () => () => {};

/** The plus (closed) or minus (open): the upright stroke scales to 0 when open. Silent. */
function Sign() {
  return (
    <svg
      className={styles.sign}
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
      <path d="M5 12h14" />
      <path className={styles["sign-upright"]} d="M12 5v14" />
    </svg>
  );
}

function Count({ count }: { count: string }) {
  return <span className={styles["fold-count"]}>{count}</span>;
}

function Face({ title, count }: { title: ReactNode; count: string | null }) {
  return (
    <>
      <span className={styles["fold-text"]}>
        <span>{title}</span>
        {count !== null && <Count count={count} />}
      </span>
      <Sign />
    </>
  );
}

/** The bar of a section whose title opens its legend: the title, and the fold's button beside it. A
 * press anywhere on the bar but the title folds. */
function LegendBar({
  id,
  title,
  count,
  titleClass,
  closed,
  asButton,
  onToggle,
  buttonRef,
}: Omit<ViewProps, "children" | "legend" | "sectionClass">) {
  const countId = `${id}-count`;
  const face = (
    <>
      <span className={styles["fold-text"]} id={countId}>
        {count !== null && <Count count={count} />}
      </span>
      <Sign />
    </>
  );
  return (
    <div className={cx(titleClass, styles["legend-bar"])}>
      <h2 id={id} className={styles["legend-heading"]}>
        {title}
      </h2>
      {asButton ? (
        <button
          ref={buttonRef}
          type="button"
          className={cx(styles.fold, styles["fold-button"])}
          aria-expanded={!closed}
          aria-labelledby={`${id} ${countId}`}
          data-fold=""
          onClick={onToggle}
        >
          {face}
        </button>
      ) : (
        <span className={styles.fold}>{face}</span>
      )}
    </div>
  );
}

type ViewProps = Props & {
  closed: boolean;
  /** The client form: a button. Off, the server's form: a span of the same class. */
  asButton: boolean;
  onToggle: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
};

/** The folding section as drawn, from its state: the `<section>` carries `data-closed` while
 * closed (the contents list reads it), and its `<h2>` holds one `<button>` that is the whole
 * bar (or, when the title opens a legend, stands beside it). The count shows only while closed. */
export function FoldView({
  id,
  title,
  count,
  sectionClass,
  titleClass,
  closed,
  asButton,
  onToggle,
  buttonRef,
  legend,
  children,
}: ViewProps) {
  const shown = closed ? count : null;
  if (legend !== undefined && legend !== null) {
    return (
      <section className={sectionClass} aria-labelledby={id} data-closed={closed ? "" : undefined}>
        <LegendBar
          id={id}
          title={title}
          count={shown}
          titleClass={titleClass}
          closed={closed}
          asButton={asButton}
          onToggle={onToggle}
          buttonRef={buttonRef}
        />
        {legend}
        <div className={styles.content} hidden={closed}>
          {children}
        </div>
      </section>
    );
  }
  return (
    <section className={sectionClass} aria-labelledby={id} data-closed={closed ? "" : undefined}>
      <h2 id={id} className={cx(titleClass, styles.folded)}>
        {asButton ? (
          <button
            ref={buttonRef}
            type="button"
            className={cx(styles.fold, styles["fold-button"])}
            aria-expanded={!closed}
            data-fold=""
            onClick={onToggle}
          >
            <Face title={title} count={shown} />
          </button>
        ) : (
          <span className={styles.fold}>
            <Face title={title} count={shown} />
          </span>
        )}
      </h2>
      <div className={styles.content} hidden={closed}>
        {children}
      </div>
    </section>
  );
}

/** A section that folds. The server sends the bar's face as a plain `<span>` and the section
 * open; the button replaces it when scripts run, so nothing jumps. The state comes back on Back
 * and forward (`useVisitState`). */
export function SectionFold(props: Props) {
  const [closed, setClosed] = useVisitState(`fold|${props.id}`, false);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const button = useRef<HTMLButtonElement>(null);
  const pressed = useRef(false);

  // Closing shortens the page: keep the pressed bar on screen.
  useEffect(() => {
    if (closed && pressed.current) button.current?.scrollIntoView({ block: "nearest" });
    pressed.current = false;
  }, [closed]);

  return (
    <FoldView
      {...props}
      closed={closed}
      asButton={hydrated}
      buttonRef={button}
      onToggle={() => {
        pressed.current = true;
        setClosed(!closed);
      }}
    />
  );
}
