import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { FILTER_CLEAR_CHOSEN, PLAYERS_NONE_TITLE } from "@/lib/labels";
import styles from "./none-found.module.css";

/** A list of players left with nobody: the words, and the way back to everyone. */
export function NoneFound({ href }: { href: string }) {
  return (
    <div className={styles.none}>
      <p>
        <b>{PLAYERS_NONE_TITLE}</b>
      </p>
      <SiteLink href={href} scroll={false} className={pill("white")}>
        {FILTER_CLEAR_CHOSEN}
      </SiteLink>
    </div>
  );
}
