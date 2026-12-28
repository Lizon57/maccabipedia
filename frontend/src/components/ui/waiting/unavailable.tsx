import { PageColumn } from "@/components/ui/page-column";
import { FailCard } from "@/components/ui/waiting/fail-card";
import styles from "./unavailable.module.css";

export const UNAVAILABLE_TITLE = "העמוד לא נטען";
export const UNAVAILABLE_TEXT = "משהו השתבש בדרך. אפשר לנסות שוב עכשיו או בעוד כמה דקות.";

/**
 * The page shown while the site cannot work: the proxy's 503 (`/unavailable`) and the error
 * boundaries (`error.tsx`, `global-error.tsx`) all render this one. It must not call the API
 * and must not need scripts: "נסו שוב" is a plain link to the same address, so a click reloads
 * the page without any script, and "לעמוד הראשי" a plain link. `note` is a reason for the
 * developer, given in development only.
 */
export function Unavailable({ note }: { note?: string }) {
  return (
    <PageColumn clearDisc className={styles.wrap}>
      <FailCard title={UNAVAILABLE_TITLE} text={UNAVAILABLE_TEXT} home note={note} />
    </PageColumn>
  );
}
