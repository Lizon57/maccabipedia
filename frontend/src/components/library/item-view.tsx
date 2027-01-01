import { DetailsCard } from "@/components/ui/career/details-card";
import { OtherCareerCard } from "@/components/ui/career/other-career-card";
import { PhotoCard } from "@/components/ui/career/photo-card";
import { ProfileHero } from "@/components/ui/career/profile-hero";
import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { NameLink } from "@/components/ui/links/name-link";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { SectionCard } from "@/components/ui/section-card";
import type { LibraryBlock, TextRun } from "@/lib/api/types";
import type { ItemFact, LibraryItemModel } from "@/lib/library/item";
import { linkHref } from "@/lib/song/model";
import styles from "./item-view.module.css";
import { LibraryShelf } from "./library-shelf";

const TITLE_ID = "library-item-title";

const items = (facts: readonly ItemFact[]) =>
  facts.map(({ label, value, href }) => ({
    label,
    value: <NameLink href={href}>{value}</NameLink>,
  }));

/** A run of the wiki's text: bold, a link of ours or an outside one. Not the song's `Runs`: this
 * text has no footnotes, and their styles made the tickets and posters pages too heavy. */
function Run({ run }: { run: TextRun }) {
  const text = run.bold ? <strong>{run.text}</strong> : run.text;
  if (run.url !== null) {
    return (
      <a href={run.url} target="_blank" rel="noopener noreferrer">
        {text}
      </a>
    );
  }
  return <NameLink href={linkHref(run.link)}>{text}</NameLink>;
}

function Block({ block }: { block: LibraryBlock }) {
  const text = (
    <p className={styles.paragraph}>
      {block.runs.map((run, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed text, never reordered
        <Run key={index} run={run} />
      ))}
    </p>
  );
  if (block.kind !== "quote") return text;
  return (
    <blockquote className={styles.quote}>
      {text}
      {block.speaker !== null && <footer className={styles.speaker}>{block.speaker}</footer>}
    </blockquote>
  );
}

/** A book's or a film's page: the profile hero with its cover, the way to who or what it is about,
 * what the wiki says of it, and the rest of its shelf. */
export function LibraryItemView({ model }: { model: LibraryItemModel }) {
  const { cover, length, facts, card, about, more } = model;
  const count = length?.count ?? null;
  const word = length?.word ?? "";
  return (
    <>
      <ProfileHero
        sport={model.sport}
        titleId={TITLE_ID}
        crumbs={model.crumbs}
        accent={model.accent}
        card={
          cover !== null ? (
            <PhotoCard photo={cover} whole={cover} count={count} word={word} />
          ) : count !== null ? (
            <CountBox count={count} word={word} />
          ) : null
        }
        name={model.name}
        sub={model.by}
        panel={
          facts.length === 0 ? null : (
            <div className={styles.panel}>
              <FactsList
                items={items(facts)}
                tone="navy"
                columns={{ phone: 2, wide: 3 }}
                spread="wide"
              />
            </div>
          )
        }
      />
      <PageColumn>
        <PageSections className={styles.sections}>
          {card !== null && <OtherCareerCard model={card} />}
          {facts.length > 0 && (
            <DetailsCard>
              <FactsList items={items(facts)} tone="light" columns={{ phone: 2, wide: 3 }} tight />
            </DetailsCard>
          )}
          {about !== null && (
            <SectionCard id="about" title={about.title} card>
              <div className={styles.text}>
                {about.blocks.map((block, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed text, never reordered
                  <Block key={index} block={block} />
                ))}
              </div>
            </SectionCard>
          )}
          {more !== null && <LibraryShelf id="more" title={more.title} tiles={more.tiles} />}
        </PageSections>
      </PageColumn>
    </>
  );
}
