import type { ReactNode } from "react";
import { DETAILS_TITLE } from "@/lib/labels";
import styles from "./profile-hero.module.css";

const HEADING_ID = "details-heading";

/** The hero's details panel as a card under the band: phones only. */
export function DetailsCard({ children }: { children: ReactNode }) {
  return (
    <section className={styles["details-card"]} aria-labelledby={HEADING_ID}>
      <h2 id={HEADING_ID} className={styles["details-title"]}>
        {DETAILS_TITLE}
      </h2>
      {children}
    </section>
  );
}
