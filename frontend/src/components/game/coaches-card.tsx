import { NameLink } from "@/components/ui/links/name-link";
import { SectionCard } from "@/components/ui/section-card";
import type { CoachLine } from "@/lib/game/coaches";
import styles from "./coaches-card.module.css";

/** "מאמנים": the known coaches of the teams that have no table, a line each. */
export function CoachesCard({ lines }: { lines: CoachLine[] }) {
  if (lines.length === 0) return null;
  return (
    <SectionCard id="coaches-title" title={lines.length === 1 ? "מאמן" : "מאמנים"} card>
      <ul className={styles.list}>
        {lines.map((line) => (
          <li key={line.side} className={styles.line}>
            <span className={styles.team}>{line.teamName}</span>
            <span>
              <NameLink href={line.href}>{line.coach}</NameLink>
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
