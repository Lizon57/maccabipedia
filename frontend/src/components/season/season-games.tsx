import { GameCard } from "@/components/ui/game-card";
import { KindIcon } from "@/components/ui/kind-icon";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { GAMES_TITLE, gamesText, KIND_TABS_LABEL, NO_GAMES_TEXT } from "@/lib/labels";
import { type CompetitionGroup, gamesCount, type KindTab } from "@/lib/season/games";
import { competitionHeadingId, GAMES_HEADING, kindPanelId } from "@/lib/season/section-ids";
import styles from "./season-games.module.css";

/** A sub-heading per competition, then its games as cards. */
function Groups({ groups }: { groups: CompetitionGroup[] }) {
  return (
    <div className={styles.groups}>
      {groups.map((group) => {
        const headingId = competitionHeadingId(group.competitionId);
        return (
          <div key={group.competitionId}>
            <h3 id={headingId} className={styles.heading}>
              <bdi>{group.name}</bdi> · {gamesText(group.count)}
            </h3>
            <ul className={styles.grid} aria-labelledby={headingId}>
              {group.cards.map((card) => (
                <li key={card.id} className={styles.item}>
                  <GameCard card={card} />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** "משחקים": the season's official games under a title bar, in a tab per kind of competition. A
 * season with one kind has no tab list; with scripting off every kind shows, one after another.
 * The bar folds and shows the count of all its games while closed. `noGames`: the season has no
 * game at all (not even an unofficial one), and says so under a plain bar (nothing to fold). A season
 * with only unofficial games shows nothing, as before. */
export function SeasonGames({ kinds, noGames = false }: { kinds: KindTab[]; noGames?: boolean }) {
  const [first] = kinds;
  if (first === undefined) {
    if (!noGames) return null;
    return (
      <PageColumn className={styles.root}>
        <SectionCard id={GAMES_HEADING} title={GAMES_TITLE} bar>
          <p className={styles.empty}>{NO_GAMES_TEXT}</p>
        </SectionCard>
      </PageColumn>
    );
  }
  return (
    <PageColumn className={styles.root}>
      <SectionCard
        id={GAMES_HEADING}
        title={GAMES_TITLE}
        bar
        fold={{ count: gamesText(gamesCount(kinds)) }}
      >
        {kinds.length === 1 ? (
          <Groups groups={first.groups} />
        ) : (
          <Tabs
            label={KIND_TABS_LABEL}
            look="bar"
            tabs={kinds.map(({ kind, label, groups }) => ({
              key: kind,
              id: kindPanelId(kind),
              label: (
                <>
                  <KindIcon kind={kind} />
                  <span>{label}</span>
                </>
              ),
              name: label,
              content: <Groups groups={groups} />,
            }))}
          />
        )}
      </SectionCard>
    </PageColumn>
  );
}
