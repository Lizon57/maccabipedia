import type { Score } from "@/lib/api/types";
import { scoreText } from "@/lib/format";

/** The score as "2:1" (Maccabi first), never flipped by RTL. Renders nothing without a score. */
export function ScoreText({ score }: { score: Score | null }) {
  if (score === null) return null;
  return <bdi dir="ltr">{scoreText(score)}</bdi>;
}
