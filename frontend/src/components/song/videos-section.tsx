import { SectionCard, type SectionFolds } from "@/components/ui/section-card";
import type { VideoModel } from "@/lib/song/model";
import { VideoCard } from "./video-card";
import styles from "./videos.module.css";

export const VIDEOS_ID = "videos-heading";

/** A song's performances: the first large, the others under it two to a row. Used by "ביצועים" and
 * by the extras that carry videos. */
export function VideoList({ videos }: { videos: readonly VideoModel[] }) {
  const [first, ...rest] = videos;
  if (first === undefined) return null;
  return (
    <div className={styles.list}>
      <VideoCard {...first} />
      {rest.length > 0 && (
        <div className={styles.more}>
          {rest.map((each) => (
            <VideoCard key={each.video.url} {...each} />
          ))}
        </div>
      )}
    </div>
  );
}

/** "ביצועים": a song with no video has no section. */
export function VideosSection({
  videos,
  fold,
}: {
  videos: readonly VideoModel[];
  fold: SectionFolds;
}) {
  if (videos.length === 0) return null;
  return (
    <SectionCard id={VIDEOS_ID} title="ביצועים" fold={fold}>
      <VideoList videos={videos} />
    </SectionCard>
  );
}
