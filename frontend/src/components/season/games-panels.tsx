"use client";

import { GameCard } from "@/components/ui/game-card";
import { NameLink } from "@/components/ui/links/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { KindTabs } from "@/components/ui/tabs/kind-tabs";
import type { Sport } from "@/lib/api/types";
import { KIND_TABS_LABEL } from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { competitionPlace } from "@/lib/notes/places";
import { type PackedGroup, type PackedKind, unpackCard } from "@/lib/season/games-data";
import { competitionHeadingId, kindPanelId } from "@/lib/season/section-ids";
import styles from "./season-games.module.css";

/** A sub-heading per competition, then its games as cards. */
function Groups({
  groups,
  sport,
  notes,
}: {
  groups: PackedGroup[];
  sport: Sport;
  notes: NoteNumbers;
}) {
  return (
    <div className={styles.groups}>
      {groups.map((group) => {
        const headingId = competitionHeadingId(group.id);
        return (
          <div key={group.id}>
            <h3 id={headingId} className={styles.heading}>
              <NameLink href={group.href}>
                <bdi>{group.name}</bdi>
              </NameLink>{" "}
              · {group.count}
              <NoteRef number={notes[competitionPlace(group.id)]} />
            </h3>
            <ul className={styles.grid} aria-labelledby={headingId}>
              {group.cards.map((row) => (
                <li key={row[0]} className={styles.item}>
                  <GameCard card={unpackCard(row, sport)} />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** The season's games from their packed data (T84): the list of one kind, or a tab per kind. It is a
 * client block so the browser gets the small data, not the drawn cards a second time; the server
 * still draws every panel into the HTML. */
export function GamesPanels({
  kinds,
  sport,
  notes,
}: {
  kinds: PackedKind[];
  sport: Sport;
  notes: NoteNumbers;
}) {
  const [first] = kinds;
  if (first !== undefined && kinds.length === 1)
    return <Groups groups={first.groups} sport={sport} notes={notes} />;
  return (
    <KindTabs
      label={KIND_TABS_LABEL}
      tabs={kinds.map(({ kind, label, groups }) => ({
        kind,
        id: kindPanelId(kind),
        label,
        content: <Groups groups={groups} sport={sport} notes={notes} />,
      }))}
    />
  );
}
