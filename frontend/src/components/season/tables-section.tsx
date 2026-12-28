import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs/tabs";
import { TABLES_TABS_LABEL } from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { TABLE_PLACE } from "@/lib/notes/places";
import { TABLES_HEADING } from "@/lib/season/section-ids";
import type { TablesModel } from "@/lib/season/tables";
import { SeasonTable } from "./season-table";

/** "טבלאות": the league table and the others of the season, under a folding title bar, after the
 * squad and before the leaders. One tab per table (none for a single table), the first open. */
export function TablesSection({ model, notes = {} }: { model: TablesModel; notes?: NoteNumbers }) {
  const [only] = model.tables;
  return (
    <SectionCard id={TABLES_HEADING} title={model.title} fold={{ count: null }}>
      {!model.tabs && only !== undefined ? (
        <SeasonTable table={only} note={notes[TABLE_PLACE]} />
      ) : (
        <Tabs
          label={TABLES_TABS_LABEL}
          tabs={model.tables.map((table, index) => ({
            key: table.panelId,
            id: table.panelId,
            label: table.tabLabel,
            name: table.tabLabel,
            content: (
              <SeasonTable table={table} note={index === 0 ? notes[TABLE_PLACE] : undefined} />
            ),
          }))}
        />
      )}
    </SectionCard>
  );
}
