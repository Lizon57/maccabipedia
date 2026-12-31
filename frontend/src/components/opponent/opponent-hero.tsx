import { RecordHero } from "@/components/ui/record-page/record-hero";
import type { OpponentModel } from "@/lib/opponent/model";
import { LiveCountBox, LiveFacts } from "./hero-live";
import { NameToggle } from "./name-toggle";

export const OPPONENT_TITLE_ID = "opponent-title";

/** The top of the opponent page: the games box, the club's name (the `<h1>`, the whole club's
 * under every name) and country, the name toggle of a club with several names, and the facts
 * strip. The box, the toggle and the strip follow the chosen name (`OpponentScope`). */
export function OpponentHero({ model }: { model: OpponentModel }) {
  return (
    <RecordHero
      sport={model.sport}
      titleId={OPPONENT_TITLE_ID}
      crumbs={model.breadcrumb}
      box={<LiveCountBox />}
      name={model.h1}
      where={model.country === null ? [] : [model.country]}
      facts={<LiveFacts />}
    >
      <NameToggle />
    </RecordHero>
  );
}
