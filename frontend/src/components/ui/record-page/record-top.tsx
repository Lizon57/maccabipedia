import { CountBox } from "@/components/ui/count-box";
import type { CrumbItem } from "@/lib/crumbs";
import type { Fact, RecordPage } from "@/lib/record-page/model";
import { RecordFacts } from "./record-facts";
import { RecordHero } from "./record-hero";

type Top = {
  record: RecordPage;
  breadcrumb: CrumbItem[];
  /** The yellow box: a number and its word. */
  count: number;
  word: string;
  name: string;
  /** The line under the name, in parts. */
  where: string[];
  facts: Fact[];
};

/** The top of a page whose numbers never change with a choice (a venue's, a competition's). The
 * opponent's follows the chosen name, so it fills `RecordHero` itself. */
export function RecordTop({ model, titleId, pin }: { model: Top; titleId: string; pin?: boolean }) {
  return (
    <RecordHero
      sport={model.record.sport}
      titleId={titleId}
      crumbs={model.breadcrumb}
      box={<CountBox count={model.count} word={model.word} />}
      name={model.name}
      where={model.where}
      pin={pin}
      facts={<RecordFacts facts={model.facts} />}
    />
  );
}
