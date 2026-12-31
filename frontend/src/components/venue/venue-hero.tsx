import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { RecordHero } from "@/components/ui/record-page/record-hero";
import type { VenueModel } from "@/lib/venue/model";

const VENUE_TITLE_ID = "venue-title";

/** The top of the venue page: the games box, the place's name (the `<h1>`), where it is, when it
 * opened and its seats, and the facts strip. */
export function VenueHero({ model }: { model: VenueModel }) {
  const items = model.facts.map(({ label, value, score }) => ({
    label,
    value:
      score === undefined ? (
        <bdi dir={model.single ? "auto" : "ltr"}>{value}</bdi>
      ) : (
        <>
          {value} <bdi dir="ltr">{score}</bdi>
        </>
      ),
  }));
  return (
    <RecordHero
      sport={model.record.sport}
      titleId={VENUE_TITLE_ID}
      crumbs={model.breadcrumb}
      box={<CountBox count={model.count} word={model.word} />}
      name={model.name}
      where={model.where}
      facts={<FactsList items={items} tone="navy" columns={{ phone: 3, wide: items.length }} />}
    />
  );
}
