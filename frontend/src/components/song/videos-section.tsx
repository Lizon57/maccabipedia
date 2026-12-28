import { SectionCard } from "@/components/ui/section-card";
import type { SongVideo } from "@/lib/api/types";
import { stillOf } from "@/lib/songs/stills";
import { VideoCard } from "./video-card";
import styles from "./videos.module.css";

export const VIDEOS_ID = "videos-heading";

/** The titles of a list of performances: the first is named by the song, the others "ביצוע נוסף N"
 * (YouTube's own titles and channels are not ours to show). */
export function videoTitle(songName: string, index: number): string {
  return index === 0 ? songName : `ביצוע נוסף ${index}`;
}

/** A song's performances: the first large, the others under it two to a row. Used by "ביצועים" and
 * by the extras that carry videos. */
export function VideoList({
  videos,
  songName,
  firstIsMain = true,
}: {
  videos: readonly SongVideo[];
  songName: string;
  firstIsMain?: boolean;
}) {
  const [first, ...rest] = videos;
  if (first === undefined) return null;
  return (
    <div className={styles.list}>
      {/* The page's first video shows the song's still, as its card on the portal does. */}
      <VideoCard
        video={first}
        title={videoTitle(songName, 0)}
        main={firstIsMain}
        still={firstIsMain ? stillOf(first.youtube_id) : null}
      />
      {rest.length > 0 && (
        <div className={styles.more}>
          {rest.map((video, index) => (
            <VideoCard key={video.url} video={video} title={videoTitle(songName, index + 1)} />
          ))}
        </div>
      )}
    </div>
  );
}

/** "ביצועים": a song with no video has no section. */
export function VideosSection({
  videos,
  songName,
}: {
  videos: readonly SongVideo[];
  songName: string;
}) {
  if (videos.length === 0) return null;
  return (
    <SectionCard id={VIDEOS_ID} title="ביצועים">
      <VideoList videos={videos} songName={songName} />
    </SectionCard>
  );
}
