import { BrowseView } from "@/components/ui/browse/browse-view";
import { Disclaimer } from "@/components/ui/disclaimer";
import type { CrumbItem } from "@/lib/crumbs";
import { SONGS_FAIL_TITLE } from "@/lib/labels";
import { tocOn } from "@/lib/page-features";
import type { SongsModel } from "@/lib/songs/model";
import { SongsBox } from "./filter-box";
import { SongResults } from "./results";
import { SongShelf } from "./shelf";

const CRUMBS: CrumbItem[] = [
  { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
  { key: "songs", label: "שירים", href: null, plain: true },
];

/** The songs portal: its banner, box, shelves and results in a portal's frame. */
export function SongsView({ model }: { model: SongsModel }) {
  const { filters, results } = model;
  return (
    <BrowseView
      banner={{ slides: model.slides, crumbs: CRUMBS, label: "באנר השירים" }}
      title="פורטל השירים"
      toc={{ parts: model.toc, on: tocOn("songs", model.toc.length) }}
      box={
        <SongsBox
          filters={filters}
          counts={model.counts}
          seasons={model.seasons}
          organisations={model.organisations}
        />
      }
      disclaimer={<Disclaimer />}
      found={results?.found ?? ""}
      waiting={{
        text: "מסננים את השירים…",
        failure: { title: SONGS_FAIL_TITLE, text: model.failureText },
      }}
      results={results === null ? null : <SongResults model={results} />}
      shelves={model.shelves.map((shelf) => <SongShelf key={shelf.key} shelf={shelf} />)}
    />
  );
}
