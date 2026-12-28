import Link from "next/link";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { Cup } from "@/components/ui/cup";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import type { LatestEntry, ResultLine } from "@/lib/titles/model";
import styles from "./latest-section.module.css";

/** "ניצחון 3:1 על X" with the words and the score as the link to the game. */
function Line({ line, href }: { line: ResultLine; href: string }) {
  return (
    <>
      <Link href={href} className={styles["game-link"]} aria-label={line.label}>
        {line.words} <bdi dir="ltr">{line.score}</bdi>
      </Link>
      {line.opponent !== null && ` ${line.preposition} ${line.opponent}`}
    </>
  );
}

function Stage({ entry }: { entry: LatestEntry }) {
  const Ball = BRANCH_ICON[entry.sport];
  const game = entry.game;
  return (
    <article className={styles.stage}>
      <Cup kind={entry.cup} className={styles["stage-cup"]} />
      <p className={styles.tag}>
        <Ball size={17} />
        {entry.sportLabel} · עונת {entry.season}
      </p>
      <h3 className={styles["stage-name"]}>{entry.name}</h3>
      {game?.line != null && (
        <>
          <p className={styles.score} dir="ltr">
            {game.line.score}
          </p>
          <p>
            {game.line.words}
            {game.line.opponent !== null && ` ${game.line.preposition} ${game.line.opponent}`}
          </p>
        </>
      )}
      {game !== null && (
        <p>
          {game.fullDate}
          {game.venue !== null && ` · ${game.venue}`}
        </p>
      )}
      <div className={styles.buttons}>
        {game !== null && (
          <Link href={game.href} className={cx(pill("accent-framed"), styles["stage-button"])}>
            לעמוד המשחק
          </Link>
        )}
        <Link
          href={entry.seasonHref}
          className={cx(pill(game === null ? "accent-framed" : "ghost"), styles["stage-button"])}
        >
          לעונה
        </Link>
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
        <Link href={entry.seasonHref} className={styles["item-name"]}>
          {entry.name}
          <span className="sr-only">
            {" "}
            ב{entry.sportLabel}, עונת {entry.season}
          </span>
        </Link>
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
 * six before it in a list (under it on a phone). */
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
