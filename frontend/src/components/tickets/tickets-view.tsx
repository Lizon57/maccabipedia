import { BrowseView } from "@/components/ui/browse/browse-view";
import { PictureViewer } from "@/components/ui/picture-viewer/picture-viewer";
import type { CrumbItem } from "@/lib/crumbs";
import { TICKETS_TITLE } from "@/lib/labels";
import { tocOn } from "@/lib/page-features";
import type { TicketsModel } from "@/lib/tickets/model";
import { FILTER_WAIT_TEXT, TICKETS_FAIL_TITLE } from "@/lib/tickets/words";
import { TicketsBox } from "./filter-box";
import { TicketResults } from "./results";
import { TicketShelf } from "./shelf";

const CRUMBS: CrumbItem[] = [
  { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
  { key: "tickets", label: TICKETS_TITLE, href: null, plain: true },
];

/** The tickets portal (T183): its banner, box, shelves and results in a portal's frame. */
export function TicketsView({ model }: { model: TicketsModel }) {
  const { filters, results } = model;
  return (
    <>
      <PictureViewer lists={model.viewer} />
      <BrowseView
        banner={{ slides: model.slides, crumbs: CRUMBS, label: "באנר הכרטיסים" }}
        title={TICKETS_TITLE}
        toc={{ parts: model.toc, on: tocOn("tickets", model.toc.length) }}
        box={
          <TicketsBox
            filters={filters}
            counts={model.counts}
            seasons={model.seasons}
            opponents={model.opponents}
          />
        }
        found={results?.found ?? ""}
        waiting={{
          text: FILTER_WAIT_TEXT,
          failure: { title: TICKETS_FAIL_TITLE, text: model.failureText },
        }}
        results={
          results === null ? null : <TicketResults model={results} clearHref={model.clearHref} />
        }
        shelves={model.shelves.map((shelf) => <TicketShelf key={shelf.key} shelf={shelf} />)}
      />
    </>
  );
}
