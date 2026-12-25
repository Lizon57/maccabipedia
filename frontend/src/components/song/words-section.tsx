import Link from "next/link";
import type { ReactNode } from "react";
import { ClefArt } from "@/components/ui/clef-art";
import { SectionCard } from "@/components/ui/section-card";
import type { SongPage } from "@/lib/api/types";
import { type WordLine, type WordPart, wordLines } from "@/lib/song/model";
import { ChordShape } from "./chord-shape";
import styles from "./words.module.css";
import { ChordsSwitch, WordsFrame } from "./words-frame";

export const WORDS_ID = "words-heading";

function Part({ part }: { part: WordPart }) {
  let node: ReactNode = part.bold ? <strong>{part.text}</strong> : part.text;
  if (part.href !== null) {
    node = (
      <Link href={part.href} className={styles.link}>
        {node}
      </Link>
    );
  }
  if (part.chord === null) return node;
  return (
    <span className={styles.seg}>
      <b className={styles.chord} dir="ltr">
        {part.chord}
      </b>
      {node}
    </span>
  );
}

function Line({ line }: { line: WordLine }) {
  return (
    <p className={styles.line}>
      {line.parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
        <Part key={index} part={part} />
      ))}
      {line.notes.map((note) => (
        <sup key={note} className={styles.ref}>
          <a id={`note-ref-${note}`} href={`#note-${note}`} aria-label={`הערה ${note}`}>
            {note}
          </a>
        </sup>
      ))}
    </p>
  );
}

function Guitar({ chords }: { chords: NonNullable<SongPage["chords"]> }) {
  return (
    <section className={styles.guitar} aria-labelledby="guitar-heading">
      <h3 id="guitar-heading" className={styles["guitar-title"]}>
        טאבים לגיטרה
      </h3>
      {chords.shapes.length > 0 && (
        <ul className={styles.shapes}>
          {chords.shapes.map((shape) => (
            <li key={shape.name}>
              <b>{shape.name}</b>
              <ChordShape name={shape.name} frets={shape.frets} />
            </li>
          ))}
        </ul>
      )}
      {chords.tabs.length > 0 && (
        <section
          aria-label="שורות טאבים"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region must take focus so the keyboard can scroll it
          tabIndex={0}
          className={styles.tab}
          dir="ltr"
        >
          <pre>{chords.tabs.join("\n")}</pre>
        </section>
      )}
    </section>
  );
}

/** "מילים": the stanzas with a faint treble clef behind, a numbered note on a line leading to its
 * note. A song with chords has the switch on the bar, and the chords above their words and the
 * guitar tabs under the words follow it. */
export function WordsSection({ page }: { page: SongPage }) {
  const stanzas = wordLines(page.stanzas);
  const chords = page.chords;
  const body = (
    <SectionCard
      id={WORDS_ID}
      title="מילים"
      bar
      action={chords === null ? undefined : <ChordsSwitch />}
    >
      <div className={styles.paper}>
        <div className={styles.clef} aria-hidden="true">
          <ClefArt />
        </div>
        <div className={styles.words}>
          {stanzas.map((stanza, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
            <div key={index} className={styles.stanza}>
              {stanza.map((line, lineIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                <Line key={lineIndex} line={line} />
              ))}
            </div>
          ))}
        </div>
      </div>
      {chords !== null && <Guitar chords={chords} />}
    </SectionCard>
  );
  return chords === null ? body : <WordsFrame>{body}</WordsFrame>;
}
