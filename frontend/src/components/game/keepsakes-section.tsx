import type { CSSProperties } from "react";
import { LatePhoto } from "@/components/ui/late-photo";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import type { KeepsakesModel } from "@/lib/game/keepsakes";
import styles from "./keepsakes-section.module.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** The game's ticket, with room for its poster, programme and scarf (T182): one row at one height,
 * and with `beside`, on a wide window, one under the other in the page's free margin: the parent is
 * then the grid of `boxscore.module.css`. A press opens the picture in the viewer (T186). */
export function KeepsakesSection({ model, beside }: { model: KeepsakesModel; beside: boolean }) {
  const { title, named, items, rowHeight } = model;
  const ratios = items.reduce((sum, item) => sum + item.ratio, 0);
  return (
    <div className={cx(beside && styles.beside)}>
      <SectionCard id="keepsakes-heading" title={title} card>
        <ul
          className={styles.row}
          style={vars({
            "--row-height": `${rowHeight}px`,
            "--ratios": ratios,
            "--gaps": items.length - 1,
          })}
        >
          {items.map((item) => (
            <li
              key={item.href}
              className={styles.item}
              style={vars({ "--ratio": item.ratio, "--own-width": `${item.small.width}px` })}
            >
              <a
                href={item.href}
                className={styles.link}
                aria-label={item.label}
                data-picture={item.view}
              >
                <span className={styles.frame}>
                  <LatePhoto src={item.small.src} className={styles.photo} />
                </span>
                {named && <span>{item.name}</span>}
              </a>
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
