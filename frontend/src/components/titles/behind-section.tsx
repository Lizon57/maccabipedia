import { Cup } from "@/components/ui/cup";
import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import type { CupName } from "@/lib/api/types";
import { BEHIND_TITLE, DOUBLES_LEAD, DOUBLES_TITLE, TREBLES_TITLE } from "@/lib/labels";
import { BEHIND_HEADING, type CabinetModel, type SeasonsOfTitles } from "@/lib/titles/model";
import styles from "./behind-section.module.css";
import { ShelfCase } from "./shelf-case";

function Cups({ of, className }: { of: readonly CupName[]; className: string | undefined }) {
  return (
    <span className={className}>
      {of.map((cup, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a season may have two cups of a kind, and the list never changes
        <Cup key={index} kind={cup} />
      ))}
    </span>
  );
}

function Seasons({ of, cups }: { of: SeasonsOfTitles; cups: boolean }) {
  return (
    <ul className={cups ? styles.trebles : styles.doubles}>
      {of.seasons.map((season) => (
        <li key={season.label}>
          <SiteLink href={season.href} className={styles.season}>
            {season.label}
            {cups && (
              <>
                <span className="sr-only">: {season.names}</span>
                <Cups of={season.cups} className={styles.cups} />
              </>
            )}
          </SiteLink>
        </li>
      ))}
    </ul>
  );
}

/** "מאחורי המספרים" (T113): the seasons of a league and a State Cup, and those of three titles or
 * more with their cups, each opening its season. Lines that open on a phone, as the shelves. */
export function BehindSection({ doubles, trebles }: Pick<CabinetModel, "doubles" | "trebles">) {
  if (doubles === null && trebles === null) return null;
  return (
    <SectionCard id={BEHIND_HEADING} title={BEHIND_TITLE} card="flush">
      <div className={styles.cases}>
        {doubles !== null && (
          <ShelfCase
            id="doubles"
            name={DOUBLES_TITLE}
            count={doubles.count}
            last={doubles.last}
            cup={<Cups of={["plate", "state_cup"]} className={styles.sign} />}
          >
            <p className={styles.lead}>{DOUBLES_LEAD}</p>
            <Seasons of={doubles} cups={false} />
          </ShelfCase>
        )}
        {trebles !== null && (
          <ShelfCase
            id="trebles"
            name={TREBLES_TITLE}
            count={trebles.count}
            last={trebles.last}
            cup={<Cups of={trebles.seasons[0]?.cups.slice(0, 3) ?? []} className={styles.sign} />}
          >
            <Seasons of={trebles} cups />
          </ShelfCase>
        )}
      </div>
    </SectionCard>
  );
}
