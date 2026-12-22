import Link from "next/link";
import { Fragment } from "react";
import { PageColumn } from "@/components/ui/page-column";
import { ResultChip } from "@/components/ui/result-chip";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { nameParts } from "@/lib/game/hero";
import type { GameRow, GamesGroup } from "@/lib/season-games";
import styles from "./season-games.module.css";

/** An opponent name that may break after "/" as well as at spaces. */
function Name({ name }: { name: string }) {
  return (
    <>
      {nameParts(name).map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one fixed name
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </>
  );
}

/** The one link of a game: the score chip and the result in words; its name is the game.
 * Without a page to link to, the same chip and words show as plain text. */
function ResultLink({ game }: { game: GameRow }) {
  const content = (
    <>
      <ResultChip score={game.score} win={game.win} />
      <span className={styles.word}>{game.resultText}</span>
    </>
  );
  if (game.href === null) return <span className={styles["result-link"]}>{content}</span>;
  return (
    <Link href={game.href} aria-label={game.accessibleName} className={styles["result-link"]}>
      {content}
    </Link>
  );
}

function GamesTable({ group, headingId }: { group: GamesGroup; headingId: string }) {
  return (
    <table className={styles.table} aria-labelledby={headingId}>
      <thead>
        <tr>
          <th scope="col">תאריך</th>
          <th scope="col">שלב</th>
          <th scope="col">יריבה</th>
          <th scope="col">סוג משחק</th>
          <th scope="col">תוצאה</th>
          <th scope="col">מגרש</th>
        </tr>
      </thead>
      <tbody>
        {group.games.map((game) => (
          <tr key={game.id}>
            <td className={styles.nowrap}>
              <bdi dir="ltr">{game.date}</bdi>
            </td>
            <td>{game.fixture}</td>
            <td className={styles.opponent}>
              <Name name={game.opponent} />
            </td>
            <td>
              <ValueOrUnknown value={game.homeAway} />
            </td>
            <td>
              <ResultLink game={game} />
            </td>
            <td>
              <ValueOrUnknown value={game.venue} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GamesList({ group, headingId }: { group: GamesGroup; headingId: string }) {
  return (
    <ul className={styles.list} aria-labelledby={headingId}>
      {group.games.map((game) => (
        <li key={game.id} className={styles.block}>
          <div className={styles.line1}>
            <span className={styles.opponent}>
              <Name name={game.opponent} />
            </span>
            <ResultLink game={game} />
          </div>
          <div className={styles.line2}>
            <bdi dir="ltr">{game.date}</bdi>
            {game.fixture && ` · ${game.fixture}`}
            {" · "}
            <ValueOrUnknown value={game.homeAway} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * The season's games, one section per competition. From 48rem a table per group; below it a
 * two-line block per game. Each form is `display: none` at the other width, so only one is in
 * the tab order and the accessibility tree (D81).
 */
export function SeasonGames({ groups }: { groups: GamesGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <PageColumn className={styles.root}>
      {groups.map((group) => {
        const headingId = `games-${group.competitionId}`;
        return (
          <section key={group.competitionId} aria-labelledby={headingId} className={styles.group}>
            <h2 id={headingId} className={styles.heading}>
              {group.heading}
            </h2>
            <div className={styles["table-form"]}>
              <GamesTable group={group} headingId={headingId} />
            </div>
            <div className={styles["list-form"]}>
              <GamesList group={group} headingId={headingId} />
            </div>
          </section>
        );
      })}
    </PageColumn>
  );
}
