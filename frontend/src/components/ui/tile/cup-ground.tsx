import { Cup } from "@/components/ui/cup";
import type { CupName } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import styles from "./cup-ground.module.css";

/** The competition's cup, from the page's `CupDefs`: pale when it was never won. */
export function CupGround({ cup, won }: { cup: CupName; won: boolean }) {
  return <Cup kind={cup} className={cx(styles.cup, !won && styles.none)} />;
}
