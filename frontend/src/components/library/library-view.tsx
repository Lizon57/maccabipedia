import { BrowseView } from "@/components/ui/browse/browse-view";
import type { CrumbItem } from "@/lib/crumbs";
import { FAIL_TEXT } from "@/lib/labels";
import type { LibraryModel } from "@/lib/library/list";
import {
  LIBRARY_BANNER_LABEL,
  LIBRARY_FAIL_TITLE,
  LIBRARY_LABEL,
  LIBRARY_TITLE,
  LIBRARY_WAIT_TEXT,
} from "@/lib/library/words";
import { LibraryBox } from "./library-box";
import { LibraryShelf } from "./library-shelf";

const CRUMBS: CrumbItem[] = [
  { key: "fans", label: "אוהדים ותרבות", href: null, plain: true },
  { key: "library", label: LIBRARY_LABEL, href: null, plain: true },
];

/** The library (T194): the banner, the two branches over its edge, then three shelves. */
export function LibraryView({ model }: { model: LibraryModel }) {
  const { sport, slides, counts, shelves } = model;
  return (
    <BrowseView
      banner={{ slides, crumbs: CRUMBS, label: LIBRARY_BANNER_LABEL }}
      title={LIBRARY_TITLE}
      toc={{ parts: [], on: { phone: false, computer: false } }}
      box={<LibraryBox sport={sport} counts={counts} />}
      found=""
      waiting={{
        text: LIBRARY_WAIT_TEXT,
        failure: { title: LIBRARY_FAIL_TITLE, text: FAIL_TEXT },
      }}
      results={null}
      shelves={shelves.map(({ key, title, tiles }) => (
        <LibraryShelf key={key} id={`shelf-${key}`} title={title} tiles={tiles} />
      ))}
    />
  );
}
