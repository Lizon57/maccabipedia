import { Fragment } from "react";
import { SiteLink } from "@/components/ui/links/site-link";
import type { OtherCareerModel } from "@/lib/career/other";
import styles from "./other-career-card.module.css";

/** The card from a player's page to his coach page, or back (T171): one link. */
export function OtherCareerCard({ model }: { model: OtherCareerModel }) {
  return (
    <SiteLink href={model.href} className={styles.card}>
      <span className={styles.games}>
        <span className={styles.number}>{model.count}</span> {model.word}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{model.title}</span>{" "}
        <span className={styles.facts}>
          {model.facts.map((fact, index) => (
            <Fragment key={fact.text}>
              {index > 0 && " · "}
              <span className={styles.fact}>
                {fact.ltr ? <bdi dir="ltr">{fact.text}</bdi> : fact.text}
              </span>
            </Fragment>
          ))}
        </span>
      </span>
      <span className={styles.go}>
        <span className={styles["go-word"]}>{model.go}</span>
        <span aria-hidden="true">←</span>
      </span>
    </SiteLink>
  );
}
