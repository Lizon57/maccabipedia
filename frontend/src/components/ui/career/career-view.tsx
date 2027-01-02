import type { ReactNode } from "react";
import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { CareerModel } from "@/lib/career/model";
import { FROM_LIBRARY_TITLE } from "@/lib/library/words";
import { AlbumSection } from "./album-section";
import { CareerHero } from "./career-hero";
import { CareerSection } from "./career-section";
import styles from "./career-view.module.css";
import { DetailsCard } from "./details-card";
import { DetailsPanel } from "./details-panel";
import { MomentsSection } from "./moments-section";
import { OtherCareerCard } from "./other-career-card";
import { TitlesCard } from "./titles-card";

/** Few people have a book (T196): its tiles' styles load only on a page that has one. */
async function Books({ tiles }: { tiles: CareerModel["library"] }) {
  const { LibraryShelf } = await import("@/components/library/library-shelf");
  return <LibraryShelf id="from-library" title={FROM_LIBRARY_TITLE} tiles={tiles} />;
}

const PHONE_TITLES_ID = "titles-heading";

/** A whole career's page under the header: the hero, the card to his other page for one who
 * played and coached, then (on phones) the details and the titles
 * as cards, then the song and album tiles when there are any, the high points, the career section
 * (unless `career` is false) and what the page adds after it (`children`). From 48rem the details live in the hero and the
 * titles in the career section, so the phone cards are hidden. */
export function CareerView({
  model,
  titleId,
  career = true,
  children,
}: {
  model: CareerModel;
  titleId: string;
  /** false: no career section, so the titles card shows at every width (a coach of one game). */
  career?: boolean;
  children?: ReactNode;
}) {
  const { notes, at } = model.pageNotes;
  return (
    <PageNotes notes={notes}>
      <CareerHero model={model} photo={model.photo} titleId={titleId} />
      <NotesFrame notes={notes}>
        <PageColumn>
          <PageSections className={styles.sections}>
            {model.other !== null && <OtherCareerCard model={model.other} />}
            <DetailsCard>
              <DetailsPanel model={model} tone="light" />
            </DetailsCard>
            {model.titles !== null && (
              <section
                className={career ? styles["titles-card"] : undefined}
                aria-labelledby={PHONE_TITLES_ID}
              >
                <TitlesCard titles={model.titles} headingId={PHONE_TITLES_ID} level={2} />
              </section>
            )}
            {model.album !== null && <AlbumSection model={model.album} />}
            {model.library.length > 0 && <Books tiles={model.library} />}
            {model.moments !== null && <MomentsSection model={model.moments} />}
            {career && <CareerSection model={model} at={at} />}
            {children}
            <NotesSection notes={notes} />
          </PageSections>
        </PageColumn>
      </NotesFrame>
    </PageNotes>
  );
}
