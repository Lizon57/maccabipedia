import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { BoxscoreModel, BoxscorePartsModel } from "@/lib/game/model";
import type { NoteNumbers } from "@/lib/notes/notes";
import { BasketballStats } from "./basketball-stats";
import styles from "./boxscore.module.css";
import { CoachesCard } from "./coaches-card";
import { FootballTimeline } from "./football-timeline";
import { LineupsSection } from "./lineups-section";
import { PeriodStrip } from "./period-strip";
import { VolleyballPoints } from "./volleyball-points";

const NO_DATA = "אין עדיין נתוני הרכב ומהלך משחק למשחק זה";

function Parts({ parts, at }: { parts: BoxscorePartsModel; at: NoteNumbers }) {
  switch (parts.sport) {
    case "football":
      return (
        <>
          {parts.timeline ? <FootballTimeline model={parts.timeline} /> : null}
          {parts.lineups.length > 0 ? <LineupsSection sides={parts.lineups} at={at} /> : null}
        </>
      );
    case "basketball":
      return (
        <>
          {parts.periods ? <PeriodStrip model={parts.periods} /> : null}
          {parts.stats ? <BasketballStats model={parts.stats} at={at} /> : null}
        </>
      );
    case "volleyball":
      return (
        <>
          {parts.periods ? <PeriodStrip model={parts.periods} /> : null}
          {parts.points ? <VolleyballPoints model={parts.points} at={at} /> : null}
        </>
      );
  }
}

/** The boxscore under the hero (T15): the sport's parts, one muted line when none is drawn, and the
 * coaches of the teams with no table (T64). An awarded game (טכני) nobody played shows nothing. */
export function Boxscore({ model }: { model: BoxscoreModel }) {
  if (model.kind === "awarded") return null;
  if (model.kind === "missing")
    return (
      <PageColumn>
        <p className={styles.empty}>{NO_DATA}</p>
      </PageColumn>
    );
  const { notes, at } = model.notes;
  return (
    <PageNotes notes={notes}>
      <NotesFrame notes={notes}>
        <PageColumn>
          {model.drawn ? null : <p className={styles.empty}>{NO_DATA}</p>}
          {model.drawn || model.coaches.length > 0 ? (
            <PageSections className={styles.boxscore}>
              <Parts parts={model.parts} at={at} />
              <CoachesCard lines={model.coaches} />
              <NotesSection notes={notes} />
            </PageSections>
          ) : null}
        </PageColumn>
      </NotesFrame>
    </PageNotes>
  );
}
