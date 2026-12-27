import type { ReactNode } from "react";
import { PageSections } from "@/components/ui/page-sections";
import type { Boxscore as BoxscoreData, GameDetail, Sport, TeamSide } from "@/lib/api/types";
import { buildBasketball } from "@/lib/game/basketball";
import { buildCoaches } from "@/lib/game/coaches";
import { buildLineups } from "@/lib/game/lineups";
import { buildPeriods, type PeriodSport } from "@/lib/game/periods";
import { buildTimeline } from "@/lib/game/timeline";
import { buildVolleyball } from "@/lib/game/volleyball";
import { MACCABI_NAME } from "@/lib/labels";
import { BasketballStats } from "./basketball-stats";
import styles from "./boxscore.module.css";
import { CoachesCard } from "./coaches-card";
import { FootballTimeline } from "./football-timeline";
import { LineupsSection } from "./lineups-section";
import { PeriodStrip } from "./period-strip";
import { VolleyballPoints } from "./volleyball-points";

const NO_DATA = "אין עדיין נתוני הרכב ומהלך משחק למשחק זה";

type Parts = { game: GameDetail; boxscore: BoxscoreData };

/** What a sport draws: its parts, and the sides that got a table (the coach card tells the rest). */
type Drawn = { parts: ReactNode; any: boolean; tables: TeamSide[] };

function Football({ game, boxscore }: Parts): Drawn {
  const timeline = buildTimeline(boxscore, {
    maccabi: boxscore.sides[0]?.team_name ?? MACCABI_NAME,
    opponent: boxscore.sides[1]?.team_name ?? game.opponent.name,
  });
  const lineups = buildLineups(boxscore);
  return {
    any: timeline !== null || lineups.length > 0,
    tables: lineups.map((side) => side.side),
    parts: (
      <>
        {timeline ? <FootballTimeline model={timeline} /> : null}
        {lineups.length > 0 ? <LineupsSection sides={lineups} /> : null}
      </>
    ),
  };
}

/** The period strip's model, with the real names of the two sides. */
function strip(boxscore: BoxscoreData, sport: PeriodSport) {
  const [maccabi, opponent] = boxscore.sides;
  return buildPeriods(boxscore, sport, {
    maccabi: maccabi?.team_name ?? "",
    opponent: opponent?.team_name ?? "",
  });
}

function Basketball({ boxscore }: Parts): Drawn {
  const periods = strip(boxscore, "basketball");
  const stats = buildBasketball(boxscore);
  return {
    any: periods !== null || stats !== null,
    tables: stats?.sides.map((side) => side.side) ?? [],
    parts: (
      <>
        {periods ? <PeriodStrip model={periods} /> : null}
        {stats ? <BasketballStats model={stats} /> : null}
      </>
    ),
  };
}

function Volleyball({ boxscore }: Parts): Drawn {
  const periods = strip(boxscore, "volleyball");
  const points = buildVolleyball(boxscore);
  return {
    any: periods !== null || points !== null,
    tables: points?.sides.map((side) => side.side) ?? [],
    parts: (
      <>
        {periods ? <PeriodStrip model={periods} /> : null}
        {points ? <VolleyballPoints model={points} /> : null}
      </>
    ),
  };
}

// One entry per sport; handball fails `tsc` until it is given one. A part with no data is not drawn,
// so a game with only some of them shows only those.
const BOXSCORE: Record<Sport, (parts: Parts) => Drawn> = {
  football: Football,
  basketball: Basketball,
  volleyball: Volleyball,
};

/** The boxscore under the hero (T15): the sport's parts, one muted line when none is drawn, and the
 * coaches of the teams with no table (T64). Awarded games (טכני) have no boxscore at all and show nothing. */
export function Boxscore({ game, sport }: { game: GameDetail; sport: Sport }) {
  if (game.awarded !== null) return null;
  // `!`, not `=== null`: an API older than the contract has no `boxscore` field at all.
  if (!game.boxscore) return <p className={styles.empty}>{NO_DATA}</p>;
  const drawn = BOXSCORE[sport]({ game, boxscore: game.boxscore });
  const coaches = buildCoaches(game.boxscore, drawn.tables);
  return (
    <>
      {drawn.any ? null : <p className={styles.empty}>{NO_DATA}</p>}
      {drawn.any || coaches.length > 0 ? (
        <PageSections className={styles.boxscore}>
          {drawn.parts}
          <CoachesCard lines={coaches} />
        </PageSections>
      ) : null}
    </>
  );
}
