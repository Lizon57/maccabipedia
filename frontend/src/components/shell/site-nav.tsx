"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { SiteLink } from "@/components/ui/site-link";
import { cx } from "@/lib/cx";
import type { Branch, Menu, MenuEntry, MenuItem } from "@/lib/nav";
import { BRANCH_LABEL, sectionForPath } from "@/lib/nav";
import { ChevronIcon, CloseIcon, MenuIcon } from "./icons";
import { MenuLink } from "./menu-link";
import styles from "./site-nav.module.css";

// Desktop layout from this width up, phone layout below. Keep equal to the `min-width` in
// site-nav.module.css and site-header.module.css (breakpoint.test.ts checks the two CSS files).
const DESKTOP_QUERY = "(min-width: 75rem)";
const NAV_ID = "site-nav";
const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);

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
        <MenuLink href={item.href} className={cx(styles.plain, current ? styles.current : "")}>
          <bdi>{item.label}</bdi>
        </MenuLink>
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
                <MenuLink href={entry.href} className={styles.name}>
                  <bdi>{entry.label}</bdi>
                </MenuLink>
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
  menu: Menu;
  buttonClassName?: string;
  navClassName?: string;
}) {
  const pathname = usePathname();
  const currentSection = sectionForPath(pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const drawerOpenRef = useRef(false);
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

  // A route change closes everything (not returning focus: the new page owns it).
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger, not a value used inside
  useEffect(() => {
    closePanels();
    setDrawerOpen(false);
  }, [pathname, closePanels]);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  // A link click closes the panels, and the drawer too (the button gets focus back). This also
  // covers a link to the current page, where the route does not change.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest("a")) return;
      closePanels();
      if (drawerOpenRef.current) closeDrawer(true);
    };
    nav.addEventListener("click", onClick);
    return () => nav.removeEventListener("click", onClick);
  }, [closePanels, closeDrawer]);

  // Crossing the breakpoint closes the drawer.
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setDrawerOpen(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // While a panel is open, keep the dim layer's top at the menu row's bottom edge as the page scrolls,
  // and once the header has stopped sliding (it moves for 0.2s, and the row moves with it).
  useEffect(() => {
    const nav = navRef.current;
    if (!panelOpen || !nav) return;
    const update = () =>
      nav.style.setProperty("--dim-top", `${Math.max(0, nav.getBoundingClientRect().bottom)}px`);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const header = nav.closest("header");
    header?.addEventListener("transitionend", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      header?.removeEventListener("transitionend", update);
      nav.style.removeProperty("--dim-top");
    };
  }, [panelOpen]);

  // While a desktop panel is open the page stands still: the wheel, touch and keys do not scroll it.
  // Its scrollbar stays (hiding it would leave a gap or shift the page); pressing it is an outside
  // click, which closes the panel.
  useEffect(() => {
    if (!panelOpen) return;
    const held = () => window.matchMedia(DESKTOP_QUERY).matches;
    const onMove = (event: WheelEvent | TouchEvent) => {
      // Ctrl and the wheel, or two fingers, zoom.
      if (!held() || event.ctrlKey || ("touches" in event && event.touches.length > 1)) return;
      // A panel taller than a low window scrolls itself.
      const panel = (event.target as Element).closest("details[open] > div");
      if (panel && panel.scrollHeight > panel.clientHeight) return;
      event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as Element;
      // Space presses a menu button, and writes in a field, where the arrows move too.
      if (!held() || !SCROLL_KEYS.has(event.key) || target.closest("input, textarea")) return;
      if (event.key === " " && target.closest("summary, button")) return;
      // A panel taller than a low window scrolls itself, by the keys too.
      const panel = target.closest("details[open] > div");
      if (panel && panel.scrollHeight > panel.clientHeight) return;
      event.preventDefault();
    };
    document.addEventListener("wheel", onMove, { passive: false });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("wheel", onMove);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [panelOpen]);

  // Escape and outside click: listeners exist only while something is open.
  useEffect(() => {
    if (!panelOpen && !drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawerOpen) {
        closeDrawer(true);
        return;
      }
      const open = navRef.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (open) {
        open.open = false;
        open.querySelector("summary")?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      // The phone drawer covers the page: there is no "outside".
      if (drawerOpen) return;
      if (!(event.target as Element).closest("details[open]")) closePanels();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [panelOpen, drawerOpen, closeDrawer, closePanels]);

  // The phone drawer: lock the page where it is, make it inert, open a section, focus in.
  useEffect(() => {
    if (!drawerOpen) return;
    const nav = navRef.current;
    if (!nav) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const behind = [document.getElementById("main-content")];
    for (const element of behind) if (element) element.inert = true;
    if (!nav.querySelector("details[open]")) {
      const section = nav.querySelector<HTMLDetailsElement>(
        `details[data-section="${currentSection ?? ""}"]`,
      );
      (section ?? nav.querySelector<HTMLDetailsElement>("details"))?.setAttribute("open", "");
    }
    nav.querySelector("summary")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const element of behind) if (element) element.inert = false;
    };
  }, [drawerOpen, currentSection]);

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
