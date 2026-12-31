import type { ReactNode } from "react";
import { ExternalLink } from "@/components/ui/links/external-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { NoteAgain, NoteRef } from "@/components/ui/notes/note-ref";
import type { TextRun } from "@/lib/api/types";
import { linkHref } from "@/lib/song/model";
import type { SongNotes } from "@/lib/song/notes";
import styles from "./runs.module.css";

type Shared = {
  /** The page's notes, where the text may have source marks: without them a mark is left out. */
  notes?: SongNotes;
  /** The links' class, for a dark background (the hero's). */
  linkClass?: string;
  /** `-1` where the links are for the mouse only (the notes in the margin). */
  tabIndex?: number;
};

function Run({ run, notes, linkClass, tabIndex }: Shared & { run: TextRun }) {
  if (run.source !== null) {
    if (notes === undefined) return null;
    const number = notes.offset + run.source;
    return notes.first.has(run) ? (
      <NoteRef number={number} />
    ) : (
      <NoteAgain number={number} tabIndex={tabIndex} />
    );
  }
  let node: ReactNode = run.bold ? <strong>{run.text}</strong> : run.text;
  const href = linkHref(run.link);
  if (run.url !== null) {
    node = (
      <ExternalLink href={run.url} icon={false} className={linkClass} tabIndex={tabIndex}>
        {node}
      </ExternalLink>
    );
  } else if (href !== null) {
    node = (
      <SiteLink href={href} className={linkClass} tabIndex={tabIndex}>
        {node}
      </SiteLink>
    );
  }
  return node;
}

/** Text runs of the song page: bold, a link of ours, an outside link, or the number of the note
 * that holds a source. */
export function Runs({
  runs,
  linkClass = styles.link,
  ...shared
}: Shared & { runs: readonly TextRun[] }) {
  return (
    <>
      {runs.map((run, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: runs are a fixed list, never reordered
        <Run key={index} run={run} linkClass={linkClass} {...shared} />
      ))}
    </>
  );
}
