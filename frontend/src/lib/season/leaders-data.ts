// The season's leaders as small data (T150), by the way of `games-data.ts`: the list of people is
// sent once and not named again by every card, and a card is a tuple. The browser imports this file:
// types only from `leaders.ts`.
import type { LeaderCardModel, LeaderKindModel, LeaderPerson, LeadersModel } from "../leaders";

/** One card: the statistic, its title, the count of players, the rows, the note under them. The
 * season's page has every row, so there is no address of a full list. */
export type PackedLeaderCard = [
  stat: LeaderCardModel["stat"],
  title: string,
  countText: string,
  rows: LeaderCardModel["rows"],
  partial?: string,
];

export type PackedLeaders = Omit<LeadersModel, "kinds"> & {
  people: LeaderPerson[];
  kinds: (Omit<LeaderKindModel, "cards"> & { cards: PackedLeaderCard[] })[];
};

const cardId = (panelId: string, stat: string) => `${panelId}-${stat}`;

/** On the server: the model as data. */
export function packLeaders(model: LeadersModel): PackedLeaders {
  return {
    ...model,
    people: model.kinds.flatMap((kind) => kind.cards)[0]?.people ?? [],
    kinds: model.kinds.map((kind) => ({
      ...kind,
      cards: kind.cards.map(({ stat, title, countText, rows, partial, fullList }) => {
        // Dropped in silence, "הצג הכל" would show the first rows as if they were all.
        if (fullList !== null) throw new Error(`${stat}: the packed leaders hold no full list`);
        return partial === null
          ? [stat, title, countText, rows]
          : [stat, title, countText, rows, partial];
      }),
    })),
  };
}

/** In the browser: back into the model the shared block draws. */
export function unpackLeaders({ people, ...model }: PackedLeaders): LeadersModel {
  return {
    ...model,
    kinds: model.kinds.map((kind) => ({
      ...kind,
      cards: kind.cards.map(([stat, title, countText, rows, partial = null]) => ({
        stat,
        id: cardId(kind.panelId, stat),
        title,
        countText,
        rows,
        people,
        partial,
        fullList: null,
      })),
    })),
  };
}
