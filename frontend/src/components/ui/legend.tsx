import type { CSSProperties, ReactNode } from "react";
import { LEGEND_CLOSE, LEGEND_TITLE } from "@/lib/labels";
import type { LegendItem } from "@/lib/legend";
import styles from "./legend.module.css";
import { PlayerIcon } from "./player-icons";
import { TrophyIcon } from "./trophy-icon";

/** One line of a legend: a drawn sign and its words. */
export type LegendEntry = { key: string; sign: ReactNode; label: string };

/** The lines that explain one kind of thing (the bar's colours, the marks). The name shows only
 * when a legend has more than one group. */
export type LegendGroup = { key: string; name?: string; entries: LegendEntry[] };

/** What a colour means: a piece of the thing that has it. */
export function LegendSwatch({
  kind,
}: {
  kind: "maccabi" | "level" | "opponent" | "bench" | "won-set" | "top-scorer";
}) {
  return <span className={`${styles.swatch} ${styles[kind]}`} aria-hidden="true" />;
}

function signOf(item: LegendItem): ReactNode {
  if (item.kind === "icon" && item.icon !== undefined) {
    return <PlayerIcon kind={item.icon} named={false} />;
  }
  if (item.kind === "trophy") {
    return (
      <span className={styles.trophy}>
        <TrophyIcon />
      </span>
    );
  }
  return <LegendSwatch kind="top-scorer" />;
}

/** The legend of the profile icons (the season's squad, the player page), from its model. */
export function iconLegend(items: LegendItem[]): LegendGroup[] {
  if (items.length === 0) return [];
  return [
    {
      key: "icons",
      entries: items.map((item) => ({ key: item.key, sign: signOf(item), label: item.label })),
    },
  ];
}

const panelId = (id: string) => `${id}-legend`;
const nameId = (id: string) => `${id}-legend-name`;
/** The title and its window find each other by this name (CSS anchor positioning). */
const anchor = (id: string) => `--${id}-legend`;

/** A section's title as the button of its legend: the words with a dotted line under them. */
export function LegendTitle({ id, title }: { id: string; title: ReactNode }) {
  return (
    <button
      type="button"
      className={styles.title}
      style={{ anchorName: anchor(id) } as CSSProperties}
      popoverTarget={panelId(id)}
      aria-haspopup="dialog"
      aria-describedby={nameId(id)}
    >
      {title}
    </button>
  );
}

/** What the signs and colours of a section mean (T46): a sheet at the foot of a phone, a small
 * window under the title from 48rem. The browser's own popover, so it needs no script of ours: it
 * opens above everything, and closes by Escape, a press outside or Back. On paper, where nothing
 * can be pressed, it is a plain row under the title. */
export function LegendPanel({
  id,
  title,
  groups,
}: {
  id: string;
  title: ReactNode;
  groups: LegendGroup[];
}) {
  return (
    <div
      id={panelId(id)}
      popover="auto"
      role="dialog"
      aria-labelledby={nameId(id)}
      className={styles.panel}
      style={{ positionAnchor: anchor(id) } as CSSProperties}
    >
      {/* The dimmed page above the sheet: a press there closes the sheet and does nothing else. */}
      <button
        type="button"
        className={styles.scrim}
        popoverTarget={panelId(id)}
        popoverTargetAction="hide"
        tabIndex={-1}
        aria-hidden="true"
      />
      <div className={styles.sheet}>
        <div className={styles.head}>
          <p id={nameId(id)} className={styles.name}>
            {LEGEND_TITLE}: {title}
          </p>
          <button
            type="button"
            className={styles.close}
            popoverTarget={panelId(id)}
            popoverTargetAction="hide"
            aria-label={LEGEND_CLOSE}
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
        <div className={styles.groups}>
          {groups.map((group) => (
            <div key={group.key}>
              {groups.length > 1 && group.name !== undefined ? (
                <p className={styles["group-name"]}>{group.name}</p>
              ) : null}
              <ul className={styles.entries}>
                {group.entries.map((entry) => (
                  <li key={entry.key} className={styles.entry}>
                    <span className={styles.sign}>{entry.sign}</span>
                    {entry.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
