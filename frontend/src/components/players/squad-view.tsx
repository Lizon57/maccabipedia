import { NameLink } from "@/components/ui/name-link";
import { PlayerIcon } from "@/components/ui/player-icons";
import { SectionCard } from "@/components/ui/section-card";
import { SiteLink } from "@/components/ui/site-link";
import type { CurrentSquad } from "@/lib/api/types";
import { ICON_LABEL, PLAYERS_COACH_LABEL, PLAYERS_TAB_LABEL } from "@/lib/labels";
import { type SquadCardView, squadView } from "@/lib/players/squad";
import styles from "./squad-view.module.css";
import { PlayersWait } from "./wait";

function Card({ card }: { card: SquadCardView }) {
  const body = (
    <>
      <span className={styles.number}>{card.number}</span>
      <span className={styles.about}>
        <strong className={styles.name}>{card.name}</strong>
        <span className={styles.facts}>
          <span>
            {card.age}
            {card.age !== null && card.height !== null && " · "}
            {card.height !== null && (
              <>
                <bdi>{card.height.value}</bdi> {card.height.unit}
              </>
            )}
          </span>
          {card.icon !== null && <PlayerIcon kind={card.icon} className={styles.icon} />}
        </span>
      </span>
    </>
  );
  if (card.href === null) return <div className={styles.card}>{body}</div>;
  return (
    <SiteLink href={card.href} className={styles.card}>
      {body}
    </SiteLink>
  );
}

/** "הסגל הנוכחי": the icons' legend and the coach, then the cards by position. */
export function SquadView({ squad, today }: { squad: CurrentSquad; today: string }) {
  const view = squadView(squad, today);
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
