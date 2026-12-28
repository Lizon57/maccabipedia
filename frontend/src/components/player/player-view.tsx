import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { DETAILS_TITLE } from "@/lib/labels";
import { playerNotes } from "@/lib/notes/placeholder";
import type { PlayerModel } from "@/lib/player/model";
import type { PlayerPhoto } from "@/lib/player/photo";
import { AlbumSection } from "./album-section";
import { CareerSection } from "./career-section";
import { DetailsPanel } from "./details-panel";
import { PlayerHero } from "./player-hero";
import styles from "./player-view.module.css";
import { TitlesCard } from "./titles-card";

const DETAILS_ID = "details-heading";
const PHONE_TITLES_ID = "titles-heading";

/** The whole player page under the header: the hero, then (on phones) the details and the titles
 * as cards, then the song and album tiles when he has any, then the career section. From 48rem the details live in the hero and the titles in
 * the career section, so the phone cards are hidden. */
export function PlayerView({ model, photo }: { model: PlayerModel; photo: PlayerPhoto | null }) {
  const { notes, at } = playerNotes(model);
  return (
    <PageNotes notes={notes}>
      <PlayerHero model={model} photo={photo} />
      <NotesFrame notes={notes}>
        <PageColumn>
          <PageSections className={styles.sections}>
            <section className={styles["details-card"]} aria-labelledby={DETAILS_ID}>
              <h2 id={DETAILS_ID} className={styles["details-title"]}>
                {DETAILS_TITLE}
              </h2>
              <DetailsPanel model={model} tone="light" />
            </section>
            {model.titles !== null && (
              <section className={styles["titles-card"]} aria-labelledby={PHONE_TITLES_ID}>
                <TitlesCard titles={model.titles} headingId={PHONE_TITLES_ID} level={2} />
              </section>
            )}
            {model.album !== null && <AlbumSection model={model.album} />}
            <CareerSection model={model} at={at} />
            <NotesSection notes={notes} />
          </PageSections>
        </PageColumn>
      </NotesFrame>
    </PageNotes>
  );
}
