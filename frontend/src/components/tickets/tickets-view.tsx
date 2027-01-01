import { BrowseView } from "@/components/ui/browse/browse-view";
import { PictureViewer } from "@/components/ui/picture-viewer/picture-viewer";
import type { CrumbItem } from "@/lib/crumbs";
import { tocOn } from "@/lib/page-features";
import type { TicketsModel } from "@/lib/tickets/model";
import { PORTALS } from "@/lib/tickets/portals";
import { TicketsBox } from "./filter-box";
import { TicketResults } from "./results";
import { TicketShelf } from "./shelf";

/** The tickets or posters portal (T183, T193): its banner, box, shelves and results in a portal's
 * frame. */
export function TicketsView({ model }: { model: TicketsModel }) {
  const { portal, filters, results } = model;
  const { title, banner, waitText, failTitle } = PORTALS[portal];
  const crumbs: CrumbItem[] = [
    { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
    { key: portal, label: title, href: null, plain: true },
  ];
  return (
    <>
      <PictureViewer lists={model.viewer} />
      <BrowseView
        banner={{ slides: model.slides, crumbs, label: banner.label }}
        title={title}
        toc={{ parts: model.toc, on: tocOn(portal, model.toc.length) }}
        box={
          <TicketsBox
            portal={portal}
            filters={filters}
            counts={model.counts}
            seasons={model.seasons}
            opponents={model.opponents}
          />
        }
        found={results?.found ?? ""}
        waiting={{
          text: waitText,
          failure: { title: failTitle, text: model.failureText },
        }}
        results={
          results === null ? null : (
            <TicketResults portal={portal} model={results} clearHref={model.clearHref} />
          )
        }
        shelves={model.shelves.map((shelf) => <TicketShelf key={shelf.key} shelf={shelf} />)}
      />
    </>
  );
}
