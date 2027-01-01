import { SiteLink } from "@/components/ui/links/site-link";
import styles from "./facts-list.module.css";

/** A count that opens its games (T71), in a fact of `FactsList`: the whole fact is pressed, and a
 * thin line under the number says so. What follows the number (its percent) has no line. Its style
 * is in the list's file: in `name-link`'s, which every page loads, it made every page 1.6 KB heavier. */
export function CountLink({ href, text }: { href: string | null; text: string }) {
  if (href === null) return text;
  const [count = text] = text.split(" ");
  return (
    <>
      <SiteLink href={href} className={styles.count}>
        {count}
      </SiteLink>
      {text.slice(count.length)}
    </>
  );
}
