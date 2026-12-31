import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { RecordHero } from "@/components/ui/record-page/record-hero";
import type { CompetitionModel } from "@/lib/competition/model";

const COMPETITION_TITLE_ID = "competition-title";

const WHOLE = { whiteSpace: "nowrap" } as const;

/** A long "for:against" ("186,449:152,329") breaks after the colon only, never inside a number. */
function Value({ value }: { value: string }) {
  const [scored, conceded] = value.split(":");
  if (conceded === undefined) return <bdi dir="auto">{value}</bdi>;
  return (
    <bdi dir="ltr">
      <span style={WHOLE}>{scored}:</span>
      <wbr />
      <span style={WHOLE}>{conceded}</span>
    </bdi>
  );
}

/** The top of the competition page: the wins box (the games with none), the latest name (the
 * `<h1>`), its seasons, runner-ups and other names, and the record. */
export function CompetitionHero({ model }: { model: CompetitionModel }) {
  const items = model.facts.map(({ label, value, score }) => ({
    label,
    value:
      score === undefined ? (
        <Value value={value} />
      ) : (
        <>
          {value} <bdi dir="ltr">{score}</bdi>
        </>
      ),
  }));
  return (
    <RecordHero
      sport={model.record.sport}
      titleId={COMPETITION_TITLE_ID}
      crumbs={model.breadcrumb}
      box={<CountBox count={model.count} word={model.word} />}
      name={model.name}
      where={model.where}
      pin={false}
      facts={<FactsList items={items} tone="navy" columns={{ phone: 3, wide: items.length }} />}
    />
  );
}
