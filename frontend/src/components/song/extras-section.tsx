import { SectionCard } from "@/components/ui/section-card";
import type { SongExtra } from "@/lib/api/types";
import { songPicture } from "@/lib/song/pictures";
import styles from "./extras.module.css";
import { Runs } from "./runs";
import { VideoList } from "./videos-section";

/** Whether an extra draws anything: a picture we hold, text or a video. */
export function extraShows(extra: SongExtra): boolean {
  return (
    songPicture(extra.image) !== null || extra.paragraphs.length > 0 || extra.videos.length > 0
  );
}

/** The parts some pages have after the song's template (the CD cover, a chapter, a box of more
 * links), each under its own title. An extra with nothing to show (its picture is not one we hold,
 * and no text) is left out. */
export function ExtraSection({
  extra,
  index,
  songName,
}: {
  extra: SongExtra;
  index: number;
  songName: string;
}) {
  const picture = songPicture(extra.image);
  if (!extraShows(extra)) return null;
  return (
    <SectionCard id={`extra-${index + 1}-heading`} title={extra.title} bar>
      <div className={styles.body}>
        {picture !== null && (
          // biome-ignore lint/performance/noImgElement: our own small file in public/, sized by its table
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
        <VideoList videos={extra.videos} songName={songName} firstIsMain={false} />
      </div>
    </SectionCard>
  );
}
