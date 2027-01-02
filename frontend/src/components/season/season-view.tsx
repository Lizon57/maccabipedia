import { LibraryShelf } from "@/components/library/library-shelf";
import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, NotesMargin, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { FROM_LIBRARY_TITLE } from "@/lib/library/words";
import { tocOn } from "@/lib/page-features";
import type { SeasonModel } from "@/lib/season/model";
import { LIBRARY_HEADING } from "@/lib/season/section-ids";
import { AdjacentSeasons } from "./adjacent-seasons";
import { ArticlesSection } from "./articles-section";
import { CollectSection } from "./collect-section";
import { LeadersSection } from "./leaders-section";
import { NumbersSection } from "./numbers-section";
import { SeasonGames } from "./season-games";
import { SeasonHero } from "./season-hero";
import styles from "./season-view.module.css";
import { SquadSection } from "./squad-section";
import { TablesSection } from "./tables-section";

/** The season page: the hero with the previous and next seasons, then the sections, with a table
 * of contents round them. */
export function SeasonView({ model }: { model: SeasonModel }) {
  const { sport, hero, collect, numbers, squad, tables, leaders, toc } = model;
  const { previous, next } = hero;
  const adjacent = (variant: "hero" | "row") => (
    <AdjacentSeasons variant={variant} sport={sport} previous={previous} next={next} />
  );
  const hasAdjacent = previous !== null || next !== null;
  const { notes, at } = model.notes;
  const on = tocOn("season", toc.length);
  const sections = (
    <PageColumn>
      <PageSections className={styles.sections}>
        {collect !== null && <CollectSection items={collect.items} songs={collect.songs} />}
        {model.library.length > 0 && (
          <LibraryShelf id={LIBRARY_HEADING} title={FROM_LIBRARY_TITLE} tiles={model.library} />
        )}
        {numbers !== null && <NumbersSection model={numbers} />}
        {squad !== null && <SquadSection model={squad} notes={at} />}
        {tables !== null && <TablesSection model={tables} notes={at} />}
        {leaders !== null && <LeadersSection model={leaders} />}
        <SeasonGames kinds={model.kinds} sport={sport} noGames={model.noGames} notes={at} />
        {model.articles.length > 0 && <ArticlesSection articles={model.articles} />}
        <NotesSection notes={notes} />
      </PageSections>
    </PageColumn>
  );
  return (
    <>
      <SeasonHero model={hero} sport={sport} topEnd={hasAdjacent ? adjacent("hero") : undefined} />
      {hasAdjacent && <PageColumn>{adjacent("row")}</PageColumn>}
      <PageNotes notes={notes}>
        {/* The margin's notes stand under the contents' lines, or alone where a computer shows none. */}
        <PageToc
          parts={toc}
          on={on}
          below={on.computer ? <NotesMargin notes={notes} /> : undefined}
        >
          {on.computer ? sections : <NotesFrame notes={notes}>{sections}</NotesFrame>}
        </PageToc>
      </PageNotes>
    </>
  );
}
