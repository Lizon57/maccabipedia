import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { cx } from "@/lib/cx";
import type { KeepsakesModel } from "@/lib/game/keepsakes";
import type { BoxscoreModel, BoxscorePartsModel } from "@/lib/game/model";
import type { NoteNumbers } from "@/lib/notes/notes";
import { BasketballStats } from "./basketball-stats";
import styles from "./boxscore.module.css";
import { CoachesCard } from "./coaches-card";
import { FootballTimeline } from "./football-timeline";
import { KeepsakesSection } from "./keepsakes-section";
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
 * coaches of the teams with no table (T64). An awarded game (טכני) nobody played shows nothing. The
 * game's ticket (T182) comes after them, or beside them on a wide window; alone it has no margin. */
export function Boxscore({
  model,
  keepsakes,
}: {
  model: BoxscoreModel;
  keepsakes: KeepsakesModel | null;
}) {
  const ticket = (beside: boolean) =>
    keepsakes === null ? null : <KeepsakesSection model={keepsakes} beside={beside} />;
  if (model.kind !== "told") {
    const missing = model.kind === "missing";
    if (!missing && keepsakes === null) return null;
    return (
      <PageColumn>
        {missing ? <p className={styles.empty}>{NO_DATA}</p> : null}
        {keepsakes === null ? null : (
          <PageSections className={missing ? styles.alone : styles.boxscore}>
            {ticket(false)}
          </PageSections>
        )}
      </PageColumn>
    );
  }
  const { notes, at } = model.notes;
  const { drawn, coaches } = model;
  return (
    <PageNotes notes={notes}>
      <NotesFrame notes={notes}>
        <PageColumn>
          {drawn ? null : <p className={styles.empty}>{NO_DATA}</p>}
          {drawn || coaches.length > 0 || keepsakes !== null ? (
            <PageSections className={styles.boxscore}>
              <div className={cx(styles.layout, drawn && keepsakes !== null && styles.wide)}>
                <div className={styles.parts}>
                  <Parts parts={model.parts} at={at} />
                  <CoachesCard lines={coaches} />
                </div>
                {ticket(drawn)}
                <NotesSection notes={notes} />
              </div>
            </PageSections>
          ) : null}
        </PageColumn>
      </NotesFrame>
    </PageNotes>
  );
}
