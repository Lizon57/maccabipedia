// The view-model of a book's or a film's page (T194). Pure.
import type { LibraryBlock, LibraryPage, Sport } from "../api/types";
import { type OtherCareerModel, periodFacts } from "../career/other";
import type { Picture } from "../collectibles/picture";
import type { CrumbItem } from "../crumbs";
import { formatNumber } from "../format";
import {
  appearancesWord,
  gamesWord,
  OTHER_PAGE_LABEL,
  SPORT_LABEL,
  titlesCountText,
} from "../labels";
import { coachHref, links, paths, playerHref } from "../routes";
import { type LibraryTile, libraryTile } from "./tile";
import {
  ABOUT_TITLE,
  atMaccabiText,
  byText,
  type CoverOf,
  FACT_LABEL,
  KIND_LABEL,
  LIBRARY_LABEL,
  lengthWord,
  moreTitle,
  SEASON_PAGE_LABEL,
  SHELF_OF_ITEM,
  seasonName,
} from "./words";

export type ItemFact = { label: string; value: string; href: string | null };

export type LibraryItemModel = {
  pageTitle: string;
  description: string;
  sport: Sport;
  crumbs: CrumbItem[];
  /** "ספר · ביוגרפיה". */
  accent: string;
  name: string;
  /** "מאת …"; null with no writer. */
  by: string | null;
  cover: (Picture & { position: string }) | null;
  /** Pages or minutes; null when not known. */
  length: { count: string; word: string } | null;
  /** Only what is known. */
  facts: ItemFact[];
  /** To the person's page or the season's; null for the rest. */
  card: OtherCareerModel | null;
  about: { title: string; blocks: LibraryBlock[] } | null;
  more: { title: string; tiles: LibraryTile[] } | null;
};

function personCard(person: LibraryPage["person"]): OtherCareerModel | null {
  if (person === null) return null;
  const href = (person.page === "player" ? playerHref : coachHref)({
    id: person.id,
    has_page: true,
  });
  if (href === null) return null;
  const { games, titles, periods } = person.career;
  return {
    href,
    count: formatNumber(games),
    word: person.page === "player" ? appearancesWord(games) : gamesWord(games),
    title: atMaccabiText(person.name),
    facts: [
      ...periodFacts(periods),
      ...(titles > 0 ? [{ text: titlesCountText(titles), ltr: false }] : []),
    ],
    go: OTHER_PAGE_LABEL[person.page],
  };
}

function seasonCard(sport: Sport, season: LibraryPage["season"]): OtherCareerModel | null {
  if (season === null) return null;
  const href = links.season(sport, season.slug);
  if (href === null) return null;
  return {
    href,
    count: formatNumber(season.games),
    word: gamesWord(season.games),
    title: seasonName(season.label),
    facts: season.titles > 0 ? [{ text: titlesCountText(season.titles), ltr: false }] : [],
    go: SEASON_PAGE_LABEL,
  };
}

function facts(page: LibraryPage, card: OtherCareerModel | null): ItemFact[] {
  const subject = page.person?.name ?? (page.season && seasonName(page.season.label));
  const known: [string, string | null | undefined, string | null][] = [
    [FACT_LABEL.about, subject, card?.href ?? null],
    [FACT_LABEL.directors, page.directors, null],
    [FACT_LABEL.year, page.year === null ? null : String(page.year), null],
    [FACT_LABEL.publisher, page.publisher, null],
  ];
  return known.flatMap(([label, value, href]) => (value ? [{ label, value, href }] : []));
}

export function libraryItemModel(page: LibraryPage, coverOf: CoverOf): LibraryItemModel {
  const stored = coverOf(page.wiki_page_id);
  const card = personCard(page.person) ?? seasonCard(page.sport, page.season);
  const accent = `${KIND_LABEL[page.kind]} · ${SHELF_OF_ITEM[page.shelf]}`;
  const by = page.writers === null ? null : byText(page.writers);
  return {
    pageTitle: page.name,
    description: [page.name, accent, by].filter(Boolean).join(", "),
    sport: page.sport,
    crumbs: [
      { key: "sport", label: SPORT_LABEL[page.sport], href: null, plain: true },
      { key: "library", label: LIBRARY_LABEL, href: paths.library({ sport: page.sport }) },
    ],
    accent,
    name: page.name,
    by,
    // The small copy is wider than the card at any screen.
    cover: stored === null ? null : { ...stored.small, position: stored.position },
    length:
      page.length === null
        ? null
        : { count: formatNumber(page.length), word: lengthWord(page.kind, page.length) },
    facts: facts(page, card),
    card,
    about:
      page.description.length === 0
        ? null
        : { title: ABOUT_TITLE[page.kind], blocks: page.description },
    more:
      page.more.length === 0
        ? null
        : {
            title: moreTitle(page.shelf),
            tiles: page.more.map((row) => libraryTile(row, coverOf)),
          },
  };
}
