import { SiteLink } from "@/components/ui/links/site-link";
import { boardOf, type MenuModel } from "@/lib/nav";
import styles from "./menu-board.module.css";
import { MenuRow } from "./menu-row";

/** The phone's open menu (T154): every section open, a line for each page that is built and one
 * small line naming those that are not. */
export function MenuBoard({ menu, hidden }: { menu: MenuModel; hidden: boolean }) {
  const { sections, columns } = boardOf(menu);
  return (
    <div className={styles.board} hidden={hidden}>
      {sections.map((section) => {
        const headingId = `menu-board-${section.id}`;
        return (
          <div key={section.id} className={styles.section}>
            <p id={headingId} className={styles.heading}>
              {section.kind === "plain" && section.href !== null ? (
                <SiteLink href={section.href}>{section.label}</SiteLink>
              ) : (
                section.label
              )}
            </p>
            {section.kind === "plain" && section.href === null ? (
              <p className={styles.soon}>בקרוב</p>
            ) : null}
            {section.kind === "panel" && section.built.length > 0 ? (
              <ul className={styles.rows} aria-labelledby={headingId}>
                {section.built.map((entry) => (
                  <MenuRow key={entry.label} entry={entry} columns={columns} />
                ))}
              </ul>
            ) : null}
            {section.kind === "panel" && section.soon.length > 0 ? (
              <p className={styles.soon}>בקרוב: {section.soon.join(" · ")}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
