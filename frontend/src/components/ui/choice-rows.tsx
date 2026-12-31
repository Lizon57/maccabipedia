"use client";

import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/shell/icons";
import { SiteLink } from "@/components/ui/links/site-link";
import { SearchField } from "@/components/ui/search-field";
import { FILTER_LIST_NONE, FILTER_LIST_SEARCH } from "@/lib/labels";
import { searchKey } from "@/lib/search-key";
import styles from "./choice-rows.module.css";

/** One row of a list of choices: a link, so it works without scripts and in a new tab. */
export type Choice = {
  value: string;
  label: string;
  href: string;
  current: boolean;
  /** How many the list would have. */
  count?: string;
  /** It would leave nothing: drawn, not pressed. */
  empty?: boolean;
};

type Props = {
  choices: readonly Choice[];
  /** A press on a row that can be pressed; without it the link is simply followed. */
  onPress?: (choice: Choice, event: MouseEvent<HTMLAnchorElement>) => void;
};

/** From this many rows a long list has its own search. */
const SEARCHED = 14;

/** The next or the previous link of the box, for the arrow keys. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (step === 0) return;
  const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>("li a")];
  const at = links.indexOf(document.activeElement as HTMLAnchorElement);
  const next = links[at === -1 ? 0 : Math.min(links.length - 1, Math.max(0, at + step))];
  if (next === undefined) return;
  event.preventDefault();
  next.focus();
}

function Row({ choice, onPress }: { choice: Choice } & Pick<Props, "onPress">) {
  const { label, href, current, count, empty } = choice;
  return (
    <li>
      <SiteLink
        href={href}
        scroll={false}
        aria-current={current ? "true" : undefined}
        aria-disabled={empty ? "true" : undefined}
        className={styles.row}
        onClick={(event) => {
          if (empty) event.preventDefault();
          else onPress?.(choice, event);
        }}
      >
        <span className={styles.tick}>
          <CheckIcon size={14} />
        </span>
        <span className={styles.label}>{label}</span> <small>{count}</small>
      </SiteLink>
    </li>
  );
}

/** A short list: the rows, the chosen one light blue with a tick. */
export function ChoiceRows({ choices, onPress }: Props) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrows only move between the links
    <div onKeyDown={moveFocus}>
      <ul className={styles.rows}>
        {choices.map((choice) => (
          <Row key={choice.value} choice={choice} onPress={onPress} />
        ))}
      </ul>
    </div>
  );
}

/** A long list: a frame that scrolls inside, with its own search over many rows, brought to the
 * chosen row when the box around it opens. A closed box forgets what was typed. */
export function ChoiceList({ choices, onPress }: Props) {
  const [find, setFind] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const key = searchKey(find);
  const found = key === "" ? choices : choices.filter((c) => searchKey(c.label).includes(key));

  useEffect(() => {
    const rows = list.current;
    if (rows === null) return;
    const show = () => {
      const chosen = rows.querySelector<HTMLElement>("[aria-current]");
      if (chosen !== null && rows.clientHeight > 0) {
        rows.scrollTop = chosen.offsetTop - (rows.clientHeight - chosen.offsetHeight) / 2;
      }
    };
    // What opens it: a group (`<details>`), a sheet or a window (`popover`), or both.
    const boxes: Element[] = [];
    for (let box = rows.parentElement; box !== null; box = box.parentElement) {
      if (box.matches("details, [popover]")) boxes.push(box);
    }
    const toggled = ({ currentTarget }: Event) => {
      const box = currentTarget as Element;
      const open = box instanceof HTMLDetailsElement ? box.open : box.matches(":popover-open");
      if (open) show();
      else setFind("");
    };
    for (const box of boxes) box.addEventListener("toggle", toggled);
    show();
    return () => {
      for (const box of boxes) box.removeEventListener("toggle", toggled);
    };
  }, []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrows only move between the links
    <div className={styles.long} onKeyDown={moveFocus}>
      {choices.length > SEARCHED && (
        <div className={styles.find}>
          <SearchField
            tone="thin"
            label={FILTER_LIST_SEARCH}
            value={find}
            onChange={(event) => setFind(event.target.value)}
            onClear={() => setFind("")}
          />
        </div>
      )}
      <ul ref={list} className={styles.list}>
        {found.map((choice) => (
          <Row key={choice.value} choice={choice} onPress={onPress} />
        ))}
      </ul>
      {found.length === 0 && <p className={styles.nope}>{FILTER_LIST_NONE}</p>}
    </div>
  );
}
