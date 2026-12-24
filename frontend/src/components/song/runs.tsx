import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "@/components/ui/external-link";
import type { TextRun } from "@/lib/api/types";
import { linkHref } from "@/lib/song/model";
import styles from "./runs.module.css";

/** The runs whose footnote mark carries the anchor a source's way back leads to: the first mark
 * of each source (a second mark of the same source has no id, ids stay unique). */
export function firstSourceMarks(groups: readonly (readonly TextRun[])[]): Set<TextRun> {
  const seen = new Set<number>();
  const first = new Set<TextRun>();
  for (const runs of groups) {
    for (const run of runs) {
      if (run.source !== null && !seen.has(run.source)) {
        seen.add(run.source);
        first.add(run);
      }
    }
  }
  return first;
}

function Run({
  run,
  anchored,
  linkClass,
}: {
  run: TextRun;
  anchored: boolean;
  linkClass: string | undefined;
}) {
  if (run.source !== null) {
    return (
      <sup className={styles.mark}>
        <a
          id={anchored ? `source-ref-${run.source}` : undefined}
          href={`#source-${run.source}`}
          aria-label={`מקור ${run.source}`}
        >
          [{run.source}]
        </a>
      </sup>
    );
  }
  let node: ReactNode = run.bold ? <strong>{run.text}</strong> : run.text;
  const href = linkHref(run.link);
  if (run.url !== null) {
    node = (
      <ExternalLink href={run.url} icon={false} className={linkClass}>
        {node}
      </ExternalLink>
    );
  } else if (href !== null) {
    node = (
      <Link href={href} className={linkClass}>
        {node}
      </Link>
    );
  }
  return node;
}

/** Text runs of the song page: bold, a link of ours, an outside link, or a footnote mark that
 * leads to its source. */
export function Runs({
  runs,
  marks,
  linkClass = styles.link,
}: {
  runs: readonly TextRun[];
  marks?: ReadonlySet<TextRun>;
  /** The links' class, for a dark background (the hero's). */
  linkClass?: string;
}) {
  return (
    <>
      {runs.map((run, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: runs are a fixed list, never reordered
        <Run key={index} run={run} anchored={marks?.has(run) ?? false} linkClass={linkClass} />
      ))}
    </>
  );
}
