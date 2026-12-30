import { iconLegend } from "@/components/ui/legend";
import { PlayerIcon } from "@/components/ui/player-icons";
import { SectionCard } from "@/components/ui/section-card";
import type { NoteNumbers } from "@/lib/notes/notes";
import { SQUAD_HEADING } from "@/lib/season/section-ids";
import type { SquadModel } from "@/lib/season/squad";
import { packSquad } from "@/lib/season/squad-data";
import type { DrawnIcons } from "./player-card";
import { SquadRows } from "./squad-rows";
import styles from "./squad-section.module.css";
import { StaffCard } from "./staff-card";

/** The icons of this season's cards, each drawn once. */
function drawnIcons({ rows }: SquadModel): DrawnIcons {
  const kinds = new Set(rows.flatMap((row) => row.cards.flatMap((card) => card.icons)));
  return Object.fromEntries(
    [...kinds].map((kind) => [kind, <PlayerIcon key={kind} kind={kind} />]),
  );
}

/** "סגל וצוות מקצועי": the staff card and a row per position; the title opens the legend.
 * The cards travel as small data (T150). */
export function SquadSection({ model, notes = {} }: { model: SquadModel; notes?: NoteNumbers }) {
  return (
    <SectionCard
      id={SQUAD_HEADING}
      title={model.title}
      fold={{ count: model.countText }}
      legend={iconLegend(model.legend)}
    >
      {model.partialNote !== null && <p className={styles.note}>{model.partialNote}</p>}
      {model.topScorerNote !== null && <p className={styles.note}>{model.topScorerNote}</p>}
      {model.starNote !== null && <p className={styles.note}>{model.starNote}</p>}
      {model.staff !== null && <StaffCard model={model.staff} notes={notes} />}
      <SquadRows
        positions={packSquad(model.rows)}
        topScorerLabel={model.topScorerLabel}
        icons={drawnIcons(model)}
        notes={notes}
      />
    </SectionCard>
  );
}
