// A portal's banner (T183): one slide, a collage of our own pictures. Its numbers are counted from
// the chosen branch's rows, so they follow the data.
import type { Sport } from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import { bannerPicture } from "@/lib/pictures";
import { seasonValue } from "./filters";
import { PORTALS, type PortalKey } from "./portals";
import type { TicketRow } from "./select";
import { newestFullSeason } from "./shelves";

/** The collage's stored width, no wider than our widest banner. */
const WIDTH = 1280;

function collage(name: string) {
  const files = bannerPicture(name, WIDTH);
  return files === null ? null : { ...files, focus: "center" };
}

/** `rows`: every branch's; `sport`: the chosen one, whose numbers and button the slide says. */
export function bannerSlides(
  rows: readonly TicketRow[],
  sport: Sport,
  portal: PortalKey = "tickets",
): BannerSlide[] {
  const { path, banner } = PORTALS[portal];
  const branch = rows.filter((row) => row.sport === sport);
  const season = newestFullSeason(branch);
  const button = season === null ? (banner.all?.label ?? null) : banner.season(season);
  return [
    {
      key: "all",
      title: banner.title,
      text: banner.text(sport, branch),
      button,
      href: path({
        sport,
        ...(season === null ? { kind: banner.all?.kind } : { season: seasonValue(season) }),
      }),
      photo: collage(banner.collage),
      credit: null,
    },
  ];
}
