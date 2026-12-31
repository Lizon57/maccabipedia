import { TrophyDisc } from "@/components/ui/trophy-disc";
import { titlesCountText } from "@/lib/labels";
import styles from "./career-table.module.css";

/** A yellow trophy disc per title of a season; screen readers get the count once. */
export function TrophyMarks({ count, id }: { count: number; id: string }) {
  if (count <= 0) return null;
  return (
    <span className={styles.trophies}>
      {Array.from({ length: count }, (_, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical decorative discs, never reordered
        <TrophyDisc key={`${id}-${n}`} className={styles.trophy} />
      ))}
      <span className="sr-only">{titlesCountText(count)}</span>
    </span>
  );
}
