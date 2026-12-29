import type { ComponentProps } from "react";
import { Banner } from "./banner";
import styles from "./team-banner.module.css";

/** The portals' banner with team photos (players, seasons): wide photos of many heads. */
export function TeamBanner(props: ComponentProps<typeof Banner>) {
  return (
    <div className={styles.team}>
      <Banner {...props} />
    </div>
  );
}
