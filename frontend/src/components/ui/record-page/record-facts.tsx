import { CountLink } from "@/components/ui/count-link";
import { FactsList } from "@/components/ui/facts-list";
import type { Fact } from "@/lib/record-page/model";

const WHOLE = { whiteSpace: "nowrap" } as const;

/** A long "for:against" ("186,449:152,329") breaks after the colon only, never inside a number. */
function Value({ value, href }: { value: string; href: string | null }) {
  const [scored, conceded] = value.split(":");
  if (conceded === undefined)
    return (
      <bdi dir="auto">
        <CountLink href={href} text={value} />
      </bdi>
    );
  return (
    <bdi dir="ltr">
      <span style={WHOLE}>{scored}:</span>
      <wbr />
      <span style={WHOLE}>{conceded}</span>
    </bdi>
  );
}

/** The facts strip of a page of one thing's games. */
export function RecordFacts({ facts }: { facts: readonly Fact[] }) {
  const items = facts.map(({ label, value, score, href = null }) => ({
    label,
    value:
      score === undefined ? (
        <Value value={value} href={href} />
      ) : (
        <>
          {value} <bdi dir="ltr">{score}</bdi>
        </>
      ),
  }));
  return <FactsList items={items} tone="navy" columns={{ phone: 3, wide: items.length }} />;
}
