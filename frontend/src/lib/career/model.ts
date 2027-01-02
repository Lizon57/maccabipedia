// What a page of a career shows (T29, T135), as data: the player page's and the coach page's. The
// blocks of `components/ui/career/` draw it.

import type { Sport } from "../api/types";
import type { CrumbItem } from "../crumbs";
import type { CAREER_FIRST_COLUMN, KIND_ORDER } from "../labels";
import type { IconKind, LegendItem } from "../legend";
import type { LibraryTile } from "../library/tile";
import type { PageNotesModel } from "../notes/notes";
import type { PlayerPhoto } from "../player/photo";
import type { AlbumModel } from "./album";
import type { Cell, ColumnHead } from "./columns";
import type { MomentsModel } from "./moments";
import type { OtherCareerModel } from "./other";

/** A fact of the strip or the details; one with a null value is not known, and does not show.
 * `href`: the games the value counts. */
export type Stat = { label: string; value: Cell | null; href?: string | null };
export type Detail = { label: string; value: string };

export type SubRow = { key: string; label: string; cells: Cell[] };

export type PeriodRow = {
  key: string;
  /** "תקופה שנייה". */
  label: string;
  /** "2022–2025" (read left to right) or "2019 – היום". */
  years: string;
  yearsLtr: boolean;
  cells: Cell[];
};

export type SeasonGroup = {
  key: string;
  label: string;
  /** null: no page to lead to. */
  href: string | null;
  captain: boolean;
  /** Titles of the season: a trophy each. */
  titles: number;
  /** The newest season starts open. */
  open: boolean;
  cells: Cell[];
  rows: SubRow[];
};

/** The seasons under their period; one group with no period for a career of one spell. */
export type PeriodSeasons = { period: PeriodRow | null; seasons: SeasonGroup[] };

export type KindRow = {
  key: string;
  kind: (typeof KIND_ORDER)[number];
  label: string;
  cells: Cell[];
  rows: SubRow[];
};

export type OpponentRow = { key: string; label: string; href: string | null; cells: Cell[] };

/** `href` null: a season that is not one of the periods' (none today), plain text. */
export type TitleSeason = { label: string; href: string | null };
export type TitleRow = { key: string; count: number | null; name: string; seasons: TitleSeason[] };

export type CareerModel = {
  pageTitle: string;
  /** null when we hold no photo of the person. */
  photo: PlayerPhoto | null;
  /** The card to his other page, for one who played and coached (T171); null for the rest. */
  other: OtherCareerModel | null;
  /** The song and album tiles (T51); null when there are none. */
  album: AlbumModel | null;
  /** The library's items about the person (T196); empty: no section. */
  library: LibraryTile[];
  /** The high points (T92); null when there is none. */
  moments: MomentsModel | null;
  sport: Sport;
  hero: {
    crumbs: CrumbItem[];
    accent: string;
    count: string;
    word: string;
    name: string;
    foreignName: string | null;
    icons: IconKind[];
    strip: Stat[];
  };
  details: Detail[];
  /** `ltr`: all digits (a finished span), read left to right; "... – היום" is not. */
  periods: { label: string; items: { text: string; ltr: boolean }[]; several: boolean };
  titles: { heading: string; rows: TitleRow[] } | null;
  columns: ColumnHead[];
  /** So many columns that their cells take less room at the sides. */
  dense?: boolean;
  total: Cell[];
  periodSeasons: PeriodSeasons[];
  kinds: KindRow[];
  opponents: OpponentRow[];
  opponentsNote: string | null;
  legend: LegendItem[];
  /** The footnotes under the table, only those that apply. */
  notes: string[];
  firstColumn: typeof CAREER_FIRST_COLUMN;
  /** The numbered notes (T103), and where each number stands. */
  pageNotes: PageNotesModel;
};
