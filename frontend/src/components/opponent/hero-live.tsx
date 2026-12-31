"use client";

import { CountBox } from "@/components/ui/count-box";
import { RecordFacts } from "@/components/ui/record-page/record-facts";
import { useOpponent } from "./opponent-scope";

/** The yellow box of the hero: the games of the chosen name. */
export function LiveCountBox() {
  const { view } = useOpponent();
  return <CountBox count={view.count} word={view.word} />;
}

/** The facts strip of the hero: the numbers of the chosen name. */
export function LiveFacts() {
  const { view } = useOpponent();
  return <RecordFacts facts={view.facts} />;
}
