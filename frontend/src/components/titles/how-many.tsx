import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { DropAddress } from "@/components/ui/drop-pick";
import { DropRow } from "@/components/ui/drop-row";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import type { Drop } from "@/lib/drop";
import type { SportCard } from "@/lib/titles/model";
import styles from "./how-many.module.css";

/** "כמה מכל תואר": a card a branch with its total (its name opens the cabinet too), a row a competition (the number as text, the
 * bar drawn, all on one scale) and the button to its cabinet. */
export function HowMany({ cards, drops }: { cards: SportCard[]; drops: Drop[] }) {
  return (
    <SectionCard id="how-many" title="כמה מכל תואר">
      <DropAddress anchor="how-many">
        <DropRow drops={drops} className={styles.filters} />
      </DropAddress>
      <div className={styles.cards}>
        {cards.map((card) => {
          const Ball = BRANCH_ICON[card.sport];
          return (
            <section key={card.sport} className={styles.card} aria-labelledby={`how-${card.sport}`}>
              <h3 id={`how-${card.sport}`} className={styles.head}>
                <SiteLink href={card.href} className={styles.branch}>
                  <Ball size={20} />
                  {card.label}
                </SiteLink>
                <b className={styles.total}>{card.total}</b>
              </h3>
              <ul className={styles.rows}>
                {card.rows.map((row) => (
                  <li key={row.key} className={styles.row}>
                    <span className={styles.name}>{row.name}</span>
                    <b className={styles.count}>{row.count}</b>
                    <span className={styles.track} aria-hidden="true">
                      <span className={styles.fill} style={{ inlineSize: `${row.share}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
              <SiteLink href={card.href} className={cx(pill("tint"), styles.button)}>
                {card.button}
                {/* Mirrored in right-to-left text: drawn pointing left. */}
                <span aria-hidden="true">›</span>
              </SiteLink>
            </section>
          );
        })}
      </div>
    </SectionCard>
  );
}
