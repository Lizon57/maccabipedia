import { NameLink } from "@/components/ui/links/name-link";
import { NumberBadge } from "@/components/ui/number-badge";
import { PlayerIcon } from "@/components/ui/player-icons";
import { SectionCard } from "@/components/ui/section-card";
import { ICON_LABEL, PLAYERS_COACH_LABEL, PLAYERS_TAB_LABEL } from "@/lib/labels";
import type { SquadCardModel, SquadModel } from "@/lib/players/squad";
import { PlayerTile, tileName } from "./player-tile";
import styles from "./squad-view.module.css";
import { PlayersWait } from "./wait";

function Card({ card }: { card: SquadCardModel }) {
  return (
    <PlayerTile href={card.href} photo={card.photo}>
      <span className={styles.about}>
        <strong className={tileName}>{card.name}</strong>
        <span className={styles.facts}>
          <span className={styles.measures}>
            {card.age !== null && <span>{card.age}</span>}
            {card.age !== null && card.height !== null && <span className={styles.dot}> · </span>}
            {card.height !== null && (
              <span>
                <bdi>{card.height.value}</bdi> {card.height.unit}
              </span>
            )}
          </span>
          {card.icon !== null && <PlayerIcon kind={card.icon} className={styles.icon} />}
        </span>
      </span>
      {/* Last, so a screen reader says the name first. */}
      {card.number !== null && <NumberBadge number={card.number} />}
    </PlayerTile>
  );
}

/** "הסגל הנוכחי": the icons' legend and the coach, then the cards by position. */
export function SquadView({ model: view }: { model: SquadModel }) {
  return (
    <PlayersWait>
      <SectionCard
        id="squad-heading"
        title={PLAYERS_TAB_LABEL.squad}
        action={<span className={styles.season}>{view.season}</span>}
      >
        <div className={styles.key}>
          {view.icons.map((icon) => (
            <span key={icon} className={styles.entry}>
              <PlayerIcon kind={icon} named={false} />
              {ICON_LABEL[icon]}
            </span>
          ))}
          {view.coach !== null && (
            <span className={styles.entry}>
              {PLAYERS_COACH_LABEL}:
              <b>
                <NameLink href={view.coach.href}>{view.coach.name}</NameLink>
              </b>
            </span>
          )}
        </div>
        <div className={styles.squad}>
          {view.groups.map((group) => (
            <div key={group.key}>
              <h3 className={styles.position}>{group.title}</h3>
              <ul className={styles.cards}>
                {group.cards.map((card) => (
                  <li key={card.key}>
                    <Card card={card} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </SectionCard>
    </PlayersWait>
  );
}
