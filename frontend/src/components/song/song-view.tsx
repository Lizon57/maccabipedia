import { Disclaimer } from "@/components/ui/disclaimer";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { SongPage } from "@/lib/api/types";
import { AboutSection, hasAbout } from "./about-section";
import { ExtraSection, extraShows } from "./extras-section";
import { SongHero } from "./song-hero";
import styles from "./song-view.module.css";
import { VideosSection } from "./videos-section";
import { WordsSection } from "./words-section";

/** The whole song page under the header: the hero, the wiki's disclaimer, then the words beside a
 * column of the rest (on phones one after the other: words, performances, about, extras). With
 * nothing for the second column the words take the full width. */
export function SongView({ page }: { page: SongPage }) {
  const hasWords = page.stanzas.length > 0;
  const hasSide = page.videos.length > 0 || hasAbout(page) || page.extras.some(extraShows);
  return (
    <>
      <SongHero page={page} />
      <PageColumn>
        <PageSections className={styles.body}>
          <Disclaimer />
          <div className={hasWords && hasSide ? styles.duo : styles.solo}>
            {hasWords && <WordsSection page={page} />}
            {hasSide && (
              <div className={styles.side}>
                <VideosSection videos={page.videos} songName={page.name} />
                {hasAbout(page) && <AboutSection page={page} />}
                {page.extras.map((extra, index) => (
                  <ExtraSection
                    // biome-ignore lint/suspicious/noArrayIndexKey: extras are a fixed list, titles may repeat
                    key={index}
                    extra={extra}
                    index={index}
                    songName={page.name}
                  />
                ))}
              </div>
            )}
          </div>
        </PageSections>
      </PageColumn>
    </>
  );
}
