import { SectionCard, type SectionFolds } from "@/components/ui/section-card";
import type { ExtraModel } from "@/lib/song/model";
import styles from "./extras.module.css";
import { Runs } from "./runs";
import { VideoList } from "./videos-section";

/** The parts some pages have after the song's template (the CD cover, a chapter, a box of more
 * links), each under its own title. */
export function ExtraSection({ extra, fold }: { extra: ExtraModel; fold: SectionFolds }) {
  const { picture } = extra;
  return (
    <SectionCard id={extra.id} title={extra.title} fold={fold}>
      <div className={styles.body}>
        {picture !== null && (
          // biome-ignore lint/performance/noImgElement: our own small file, through `lib/pictures.ts`, sized by its table
          <img
            className={styles.picture}
            src={picture.src}
            width={picture.width}
            height={picture.height}
            alt={picture.alt}
            loading="lazy"
          />
        )}
        {extra.paragraphs.map((runs, paragraph) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are a fixed list
          <p key={paragraph} className={styles.paragraph}>
            <Runs runs={runs} />
          </p>
        ))}
        <VideoList videos={extra.videos} />
      </div>
    </SectionCard>
  );
}
