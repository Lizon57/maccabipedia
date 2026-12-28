import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { Cup } from "@/components/ui/cup";
import { SiteLink } from "@/components/ui/links/site-link";
import { SectionCard } from "@/components/ui/section-card";
import type { LatestEntry, ResultLine } from "@/lib/titles/model";
import styles from "./latest-section.module.css";

/** "ניצחון 3:1 על X" with the words and the score as the link to the game. */
function Line({ line, href }: { line: ResultLine; href: string }) {
  return (
    <>
      <SiteLink href={href} className={styles["game-link"]} aria-label={line.label}>
        {line.words} <bdi dir="ltr">{line.score}</bdi>
      </SiteLink>
      {line.opponent !== null && ` ${line.preposition} ${line.opponent}`}
    </>
  );
}

/** The newest title. Its season and its result are the links: no buttons (owner, 2026-12-28). */
function Stage({ entry }: { entry: LatestEntry }) {
  const Ball = BRANCH_ICON[entry.sport];
  const game = entry.game;
  const line = game?.line ?? null;
  return (
    <article className={styles.stage}>
      <Cup kind={entry.cup} className={styles["stage-cup"]} />
      <div className={styles["stage-text"]}>
        <p className={styles.tag}>
          <Ball size={17} />
          <span>
            {entry.sportLabel} ·{" "}
            <SiteLink href={entry.seasonHref} className={styles["stage-link"]}>
              <span className="sr-only">עונת </span>
              {entry.season}
            </SiteLink>
          </span>
        </p>
        <h3 className={styles["stage-name"]}>{entry.name}</h3>
        {game !== null && line !== null && (
          <SiteLink href={game.href} className={styles["stage-game"]}>
            <span className={styles.score} dir="ltr">
              {line.score}
            </span>{" "}
            <span className={styles["stage-line"]}>
              {line.words}
              {line.opponent !== null && ` ${line.preposition} ${line.opponent}`}
            </span>
          </SiteLink>
        )}
        {game !== null && (
          <p>
            {line === null ? (
              <SiteLink href={game.href} className={styles["stage-link"]}>
                {game.fullDate}
              </SiteLink>
            ) : (
              game.fullDate
            )}
            {game.venue !== null && ` · ${game.venue}`}
          </p>
        )}
      </div>
    </article>
  );
}

function Before({ entry }: { entry: LatestEntry }) {
  const Ball = BRANCH_ICON[entry.sport];
  const game = entry.game;
  return (
    <li className={styles.item}>
      <Cup kind={entry.cup} />
      <div className={styles["item-text"]}>
        <SiteLink href={entry.seasonHref} className={styles["item-name"]}>
          {entry.name}
          <span className="sr-only">
            {" "}
            ב{entry.sportLabel}, עונת {entry.season}
          </span>
        </SiteLink>
        {game?.line != null ? (
          <p className={styles["item-line"]}>
            <Line line={game.line} href={game.href} />
          </p>
        ) : null}
      </div>
      <p className={styles.when}>
        <Ball size={17} />
        {game !== null ? game.date : <span>{entry.season}</span>}
      </p>
    </li>
  );
}

/** "התואר האחרון": the newest title of all branches on a stage with the game's details, and the
 * four before it in a list (under it on a phone). */
export function LatestSection({ stage, before }: { stage: LatestEntry; before: LatestEntry[] }) {
  return (
    <SectionCard id="latest" title="התואר האחרון">
      <div className={styles.two}>
        <Stage entry={stage} />
        <ol className={styles.list}>
          {before.map((entry) => (
            <Before key={entry.key} entry={entry} />
          ))}
        </ol>
      </div>
    </SectionCard>
  );
}
