// The portal's banner (T50): every slide's words, photo and button in this one place, easy to
// edit. The numbers are counted from the rows, so they follow the data; the names of songs and
// "יותר מעשרה", "שישה שחקנים" are written by hand, so check them again after a new export.
//
// The photos are the wiki's own promotion photos of its songs page (its resized versions, copied
// once): the stands of Maccabi Fanatics against Haifa, 2019-09-21; the 2008-09 opening-game tifo;
// and the stands against Hapoel Tel Aviv, 2019-12-04. Where they are served from is `pictures.ts`.
import type { SongRow } from "@/lib/api/types";
import { pictureUrl } from "@/lib/pictures";
import { formatNumber } from "../format";
import { type SongsAddress, seasonValue } from "./filters";

export type BannerSlide = {
  key: string;
  title: string;
  text: string;
  button: string;
  address: SongsAddress;
  /** The photo's address, and the same photo in each width we hold, for `srcset`. */
  photo: { src: string; srcSet: string; focus: string };
  /** The photographer's credit, when the picture carries one at its bottom edge (hidden by the crop). */
  credit: string | null;
};

const photo = (small: string, smallWidth: number, large: string | null, focus: string) => {
  const big = large ?? small;
  return {
    src: pictureUrl(big),
    srcSet:
      large === null
        ? `${pictureUrl(small)} ${smallWidth}w`
        : `${pictureUrl(small)} ${smallWidth}w, ${pictureUrl(large)} 1280w`,
    focus,
  };
};

/** The oldest season of any song (the last that has one: the rows are newest first), or null. */
function oldestSeason(rows: readonly SongRow[]): string | null {
  for (let at = rows.length - 1; at >= 0; at -= 1) {
    const season = rows[at]?.season;
    if (season) return season.label;
  }
  return null;
}

export const NOSTALGIA_SEASON = "2007/08";
export const ARGOV_SEARCH = "זוהר ארגוב";

export function bannerSlides(rows: readonly SongRow[]): BannerSlide[] {
  const oldest = oldestSeason(rows);
  const sinceThen = oldest === null ? "" : ` מעונת ${oldest}`;
  const nostalgia = rows.filter((row) => row.season?.label === NOSTALGIA_SEASON).length;
  return [
    {
      key: "all",
      title: "אוסף השירים",
      text: `מהלהיט החדש "המדים הצהובים" ועד "מה טוב להיות במכבי"${sinceThen}. מהיציע ועד לאולפן, ${formatNumber(rows.length)} שירים והרבה מאוד קצב. אז יאללה, תרימו ת'ידיים!`,
      button: "לשירי היציע",
      address: { kind: "stands" },
      photo: photo(
        "banner/stands-2019-800.webp",
        800,
        "banner/stands-2019-1280.webp",
        "center 35%",
      ),
      credit: null,
    },
    {
      key: "nostalgia",
      title: "התקף געגועים?",
      text: `מתרפקים על העבר? בעונת ${NOSTALGIA_SEASON} לבדה נולדו ${nostalgia} שירים, ואחד מהם הוא "תרימו ת'ידיים".`,
      button: `לשירים של ${NOSTALGIA_SEASON}`,
      address: { season: seasonValue(NOSTALGIA_SEASON) },
      // The wiki holds this photo at 800 only: it is soft on a wide screen.
      photo: photo("banner/tifo-2008-800.webp", 800, null, "center 40%"),
      credit: "צילום: Amos Barkan, 12p.co.il",
    },
    {
      key: "argov",
      title: "אגדות נרקמות בלילות",
      text: 'יותר מעשרה שירים נכתבו על מנגינות של זוהר ארגוב. "אלינור" לבדה הפכה לשיר של שישה שחקנים שונים.',
      button: "לשירים על מנגינות ארגוב",
      address: { q: ARGOV_SEARCH },
      photo: photo("banner/flags-2019-800.webp", 800, "banner/flags-2019-1280.webp", "center 60%"),
      credit: null,
    },
  ];
}
