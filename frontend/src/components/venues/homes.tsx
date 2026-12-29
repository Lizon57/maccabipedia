import { SPORT_ART } from "@/components/ui/hero-sport-art";
import { SectionCard } from "@/components/ui/section-card";
import { TileRow, TileRowArrows, TileRowScope } from "@/components/ui/tile-row";
import type { Sport } from "@/lib/api/types";
import { HOMES_TITLE } from "@/lib/labels";
import type { HomeModel } from "@/lib/venues/model";
import styles from "./homes.module.css";

/** The places that were home for a whole season (T146). The branch's court is drawn on every tile:
 * no photos for now (the owner, 2026-12-29). */
export function Homes({ homes, sport }: { homes: readonly HomeModel[]; sport: Sport }) {
  return (
    <TileRowScope>
      <SectionCard id="homes" title={HOMES_TITLE} action={<TileRowArrows label={HOMES_TITLE} />}>
        <TileRow label={HOMES_TITLE}>
          {homes.map((home) => (
            <li key={home.id} className={styles.tile}>
              <span className={styles.court} aria-hidden="true">
                {SPORT_ART[sport]?.landscape}
              </span>
              <h3 className={styles.name}>{home.name}</h3>
              <p className={styles.games}>
                {home.games} · <bdi dir={home.years.ltr ? "ltr" : "rtl"}>{home.years.text}</bdi>
              </p>
            </li>
          ))}
        </TileRow>
      </SectionCard>
    </TileRowScope>
  );
}
