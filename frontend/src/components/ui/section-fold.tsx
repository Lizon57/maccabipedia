"use client";

import {
  type MouseEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { cx } from "@/lib/cx";
import { FoldSign } from "./fold-sign";
import { useSlide } from "./hooks/use-slide";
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
  /** What stands on the bar before the sign: a note, or controls with presses of their own. */
  end?: ReactNode;
  /** Folds under 48rem only: from there the CSS shows the content and hides the button, whatever the
   * state, so nothing jumps as the scripts start or as a tablet turns. */
  onPhone?: boolean;
  /** The classes of the section and its heading, from `SectionCard`, so any look can fold. */
  sectionClass: string | undefined;
  titleClass: string | undefined;
  children: ReactNode;
};

const subscribe = () => () => {};

function Count({ count }: { count: string }) {
  return <span className={styles["fold-count"]}>{count}</span>;
}

function Face({
  title,
  count,
  closed,
}: {
  title: ReactNode;
  count: string | null;
  closed: boolean;
}) {
  return (
    <>
      <span className={styles["fold-text"]}>
        <span>{title}</span>
        {count !== null && <Count count={count} />}
      </span>
      <FoldSign open={!closed} />
    </>
  );
}

/** The bar of a title alone: one button inside the `<h2>`, the whole bar. */
function WholeBar({
  id,
  title,
  count,
  titleClass,
  closed,
  asButton,
  onToggle,
  buttonRef,
}: BarProps) {
  const face = <Face title={title} count={count} closed={closed} />;
  return (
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
          {face}
        </button>
      ) : (
        <span className={styles.fold}>{face}</span>
      )}
    </h2>
  );
}

/** The bar of a section with more on it than a title (its legend, a note, a control), or that folds on
 * phones only: the title, and the fold's button beside it. A press anywhere on the bar folds, but on
 * what has a press of its own. */
function BesideBar({
  id,
  title,
  count,
  titleClass,
  closed,
  asButton,
  onToggle,
  buttonRef,
  legend,
  end,
}: BarProps & Pick<Props, "legend" | "end">) {
  const countId = `${id}-count`;
  const face = (
    <>
      <span className={styles["fold-text"]} id={countId}>
        {count !== null && <Count count={count} />}
      </span>
      <FoldSign open={!closed} />
    </>
  );
  return (
    <div className={cx(titleClass, styles.beside, isDrawn(end) && styles.ended)}>
      <h2 id={id} className={cx(styles["beside-title"], isDrawn(legend) && styles.explained)}>
        {title}
      </h2>
      {end}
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

const isDrawn = (node: ReactNode) => node !== undefined && node !== null;

type ViewProps = Props & {
  closed: boolean;
  /** The client form: a button. Off, the server's form: a span of the same class. */
  asButton: boolean;
  onToggle: (event: MouseEvent) => void;
  buttonRef?: Ref<HTMLButtonElement>;
  contentRef?: Ref<HTMLDivElement>;
};

type BarProps = Omit<
  ViewProps,
  "children" | "sectionClass" | "onPhone" | "contentRef" | "legend" | "end"
>;

/** The folding section as drawn, from its state: the `<section>` carries `data-closed` while
 * closed (the contents list reads it), and its `<h2>` holds one `<button>` that is the whole
 * bar (or stands beside it: `BesideBar`). The count shows only while closed. */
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
  contentRef,
  legend,
  end,
  onPhone = false,
  children,
}: ViewProps) {
  const shown = closed ? count : null;
  const bar = { id, title, count: shown, titleClass, closed, asButton, onToggle, buttonRef };
  // One shape for both bars: a chip that comes on the bar must not mount the content anew.
  return (
    <section
      className={cx(sectionClass, onPhone && styles["on-phone"])}
      aria-labelledby={id}
      data-closed={closed ? "" : undefined}
    >
      {onPhone || isDrawn(legend) || isDrawn(end) ? (
        <BesideBar {...bar} legend={legend} end={end} />
      ) : (
        <WholeBar {...bar} />
      )}
      {legend}
      <div ref={contentRef} className={styles.content} hidden={closed && !onPhone}>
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
  const [content, onPress] = useSlide(!closed, { display: "flex", gap: "var(--space-3)" });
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
      contentRef={content}
      onToggle={(event) => {
        pressed.current = true;
        onPress(event);
        setClosed(!closed);
      }}
    />
  );
}
