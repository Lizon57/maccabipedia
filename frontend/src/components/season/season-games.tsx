import { edgeLegend } from "@/components/ui/game-card";
import { SectionCard } from "@/components/ui/section-card";
import type { Sport } from "@/lib/api/types";
import { GAMES_TITLE, gamesText, NO_GAMES_TEXT } from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { gamesCount, type KindTab } from "@/lib/season/games";
import { packGames } from "@/lib/season/games-data";
import { GAMES_HEADING } from "@/lib/season/section-ids";
import { GamesPanels } from "./games-panels";
import styles from "./season-games.module.css";

/** "משחקים": the season's official games under a title bar, in a tab per kind of competition. A
 * season with one kind has no tab list; with scripting off every kind shows, one after another.
 * The bar folds and shows the count of all its games while closed. `noGames`: the season has no
 * game at all (not even an unofficial one), and says so under a plain bar (nothing to fold). A season
 * with only unofficial games shows nothing, as before. */
export function SeasonGames({
  kinds,
  sport,
  noGames = false,
  notes = {},
}: {
  kinds: KindTab[];
  sport: Sport;
  noGames?: boolean;
  notes?: NoteNumbers;
}) {
  const [first] = kinds;
  if (first === undefined) {
    if (!noGames) return null;
    return (
      <SectionCard id={GAMES_HEADING} title={GAMES_TITLE}>
        <p className={styles.empty}>{NO_GAMES_TEXT}</p>
      </SectionCard>
    );
  }
  return (
    <SectionCard
      id={GAMES_HEADING}
      title={GAMES_TITLE}
      legend={edgeLegend(kinds.flatMap((kind) => kind.groups.flatMap((group) => group.cards)))}
      fold={{ count: gamesText(gamesCount(kinds)) }}
    >
      <div className={styles.panels}>
        <GamesPanels kinds={packGames(kinds, gamesText)} sport={sport} notes={notes} />
      </div>
    </SectionCard>
  );
}
