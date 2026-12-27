"use client";

import { CountBox } from "@/components/ui/count-box";
import { FactsList } from "@/components/ui/facts-list";
import { useOpponent } from "./opponent-scope";

/** The yellow box of the hero: the games of the chosen name. */
export function LiveCountBox({ className }: { className?: string }) {
  const { view } = useOpponent();
  return <CountBox className={className} count={view.count} word={view.word} />;
}

/** The facts strip of the hero: the numbers of the chosen name. */
export function LiveFacts() {
  const { view } = useOpponent();
  const items = view.facts.map((fact) => ({
    label: fact.label,
    value: <bdi dir="ltr">{fact.value}</bdi>,
  }));
  return <FactsList items={items} tone="navy" columns={{ phone: 3, wide: items.length }} />;
}
