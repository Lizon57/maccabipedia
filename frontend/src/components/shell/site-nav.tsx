"use client";

import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { ChevronIcon, CloseIcon, MenuIcon } from "@/components/ui/icons";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { cx } from "@/lib/cx";
import type { MenuItem, MenuModel } from "@/lib/nav";
import { sectionForPath } from "@/lib/nav";
import { MenuBoard } from "./menu-board";
import { MenuRow } from "./menu-row";
import styles from "./site-nav.module.css";
import { useDimTop } from "./use-dim-top";
import { useDrawerPage } from "./use-drawer-page";
import {
  useCloseOnBreakpoint,
  useCloseOnEscape,
  useCloseOnLink,
  useCloseOnNavigation,
  useCloseOnOutsidePress,
} from "./use-menu-closing";
import { useScrollLock } from "./use-scroll-lock";

const NAV_ID = "site-nav";

function Entry({
  item,
  current,
  onToggle,
}: {
  item: MenuItem;
  current: boolean;
  onToggle: () => void;
}) {
  if (item.kind === "plain") {
    return (
      <li>
        <MaybeLink href={item.href} className={cx(styles.plain, current ? styles.current : "")}>
          <bdi>{item.label}</bdi>
        </MaybeLink>
      </li>
    );
  }
  return (
    <li>
      {/* Native disclosure: click and keyboard, one open at a time (shared name), no JS needed. */}
      <details name={NAV_ID} className={styles.item} onToggle={onToggle}>
        <summary
          className={cx(styles.summary, current ? styles.current : "")}
          aria-current={current ? "true" : undefined}
        >
          <span>{item.label}</span>
          <span className={styles.chevron}>
            <ChevronIcon />
          </span>
        </summary>
        <div className={styles.panel}>
          <ul className={styles.entries}>
            {item.entries.map((entry) => (
              <MenuRow key={entry.label} entry={entry} columns={item.columns} />
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}

export function SiteNav({
  menu,
  buttonClassName,
  navClassName,
}: {
  menu: MenuModel;
  buttonClassName?: string;
  navClassName?: string;
}) {
  const pathname = usePathname();
  const currentSection = sectionForPath(pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Drawn at the first opening, so a page does not carry the menu twice; then kept, hidden while
  // closed: a pressed link must stay in the page until its click is over.
  const [boardDrawn, setBoardDrawn] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const closePanels = useCallback(() => {
    for (const details of navRef.current?.querySelectorAll("details[open]") ?? []) {
      (details as HTMLDetailsElement).open = false;
    }
  }, []);

  const openDrawer = () => {
    setBoardDrawn(true);
    setDrawerOpen(true);
  };

  const closeDrawer = useCallback((returnFocus: boolean) => {
    setDrawerOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  useCloseOnNavigation(pathname, closePanels, setDrawerOpen);
  useCloseOnLink(navRef, drawerOpen, { closePanels, closeDrawer });
  useCloseOnBreakpoint(setDrawerOpen);
  useDimTop(navRef, panelOpen);
  useScrollLock(panelOpen);
  useCloseOnEscape(navRef, panelOpen, drawerOpen, closeDrawer);
  useCloseOnOutsidePress(panelOpen, drawerOpen, closePanels);
  useDrawerPage(navRef, drawerOpen);

  const syncPanelOpen = () => setPanelOpen(navRef.current?.querySelector("details[open]") != null);

  const renderItems = (items: readonly MenuItem[]) =>
    items.map((item) => (
      <Entry
        key={item.id}
        item={item}
        current={item.id === currentSection}
        onToggle={syncPanelOpen}
      />
    ));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles["menu-button"], buttonClassName)}
        aria-expanded={drawerOpen}
        aria-controls={NAV_ID}
        aria-label={drawerOpen ? "סגירת התפריט" : "פתיחת התפריט"}
        onClick={() => (drawerOpen ? closeDrawer(true) : openDrawer())}
      >
        {drawerOpen ? <CloseIcon /> : <MenuIcon />}
      </button>
      <nav
        ref={navRef}
        id={NAV_ID}
        aria-label="תפריט ראשי"
        className={cx(styles.nav, navClassName)}
        data-open={drawerOpen}
      >
        {boardDrawn ? <MenuBoard menu={menu} hidden={!drawerOpen} /> : null}
        <ul className={cx(styles.side, styles.before)}>{renderItems(menu.beforeSymbol)}</ul>
        <div className={styles.gap} aria-hidden="true" />
        <ul className={styles.side}>{renderItems(menu.afterSymbol)}</ul>
      </nav>
    </>
  );
}
