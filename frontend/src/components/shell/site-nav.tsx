"use client";

import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { cx } from "@/lib/cx";
import type { Branch, MenuEntry, MenuItem, MenuModel } from "@/lib/nav";
import { BRANCH_LABEL, sectionForPath } from "@/lib/nav";
import { ChevronIcon, CloseIcon, MenuIcon } from "./icons";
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

/** One ball of a row: a link to that branch, or grey and hidden from screen readers while its page
 * is not built (the grey name says "(בקרוב)" once). The link is named by the item and the branch,
 * as no branch title stands above the columns. */
function Ball({ entry, branch }: { entry: MenuEntry; branch: Branch }) {
  const Icon = BRANCH_ICON[branch];
  const ball = entry.branches.find((candidate) => candidate.branch === branch);
  if (ball === undefined) return <span className={styles.ball} aria-hidden="true" />;
  if (ball.href === null) {
    return (
      <span className={styles.ball} aria-hidden="true">
        <Icon size={24} />
      </span>
    );
  }
  const name = `${entry.label}, ${BRANCH_LABEL[branch]}`;
  return (
    <SiteLink
      href={ball.href}
      className={cx(styles.ball, styles["ball-link"])}
      aria-label={name}
      title={name}
    >
      <Icon size={24} />
    </SiteLink>
  );
}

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
      <details name={NAV_ID} className={styles.item} data-section={item.id} onToggle={onToggle}>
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
              <li key={entry.label} className={styles.entry}>
                <MaybeLink href={entry.href} className={styles.name}>
                  <bdi>{entry.label}</bdi>
                </MaybeLink>
                {item.columns.map((branch) => (
                  <Ball key={branch} entry={entry} branch={branch} />
                ))}
              </li>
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
  const [panelOpen, setPanelOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const closePanels = useCallback(() => {
    for (const details of navRef.current?.querySelectorAll("details[open]") ?? []) {
      (details as HTMLDetailsElement).open = false;
    }
  }, []);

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
  useDrawerPage(navRef, drawerOpen, currentSection);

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
        onClick={() => (drawerOpen ? closeDrawer(true) : setDrawerOpen(true))}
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
        <ul className={cx(styles.side, styles.before)}>{renderItems(menu.beforeSymbol)}</ul>
        <div className={styles.gap} aria-hidden="true" />
        <ul className={styles.side}>{renderItems(menu.afterSymbol)}</ul>
      </nav>
    </>
  );
}
