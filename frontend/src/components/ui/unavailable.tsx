import { PageColumn } from "@/components/ui/page-column";
import styles from "./unavailable.module.css";

export const UNAVAILABLE_TITLE = "העמוד לא זמין כרגע";
export const UNAVAILABLE_TEXT = "יש תקלה זמנית באתר. נסו שוב בעוד כמה דקות.";
export const UNAVAILABLE_RETRY = "לנסות שוב";

/**
 * The page shown while the site cannot work: the proxy's 503 (`/unavailable`) and the error
 * boundaries (`error.tsx`, `global-error.tsx`) all render this one. It must not call the API
 * and must not need scripts. "לנסות שוב" is a plain link to the same address (`href=""`), so a
 * click reloads the page without any script. `note` is a reason for the developer, given in
 * development only.
 */
export function Unavailable({ note }: { note?: string }) {
  return (
    <PageColumn clearDisc className={styles.wrap}>
      <section className={styles.card} aria-labelledby="unavailable-title">
        <h1 id="unavailable-title" className={styles.title}>
          {UNAVAILABLE_TITLE}
        </h1>
        <p className={styles.text}>{UNAVAILABLE_TEXT}</p>
        {note ? <p className={styles.note}>{note}</p> : null}
        {/* biome-ignore lint/a11y/useValidAnchor: href="" is the same address, query included, with no script */}
        <a className={styles.retry} href="">
          {UNAVAILABLE_RETRY}
        </a>
      </section>
    </PageColumn>
  );
}
