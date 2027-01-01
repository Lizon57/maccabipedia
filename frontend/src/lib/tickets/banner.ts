// The portal's banner (T183): one slide, a collage of our own tickets. Its numbers are counted from
// the chosen branch's rows, so they follow the data.
import type { Sport } from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import { formatNumber } from "@/lib/format";
import { SPORT_LABEL } from "@/lib/labels";
import { bannerPicture } from "@/lib/pictures";
import { paths } from "@/lib/routes";
import { seasonValue } from "./filters";
import type { TicketRow } from "./select";
import { newestFullSeason } from "./shelves";

/** The collage's stored width, no wider than our widest banner. */
const WIDTH = 1280;

function collage() {
  const files = bannerPicture("tickets/banner/collage.webp", WIDTH);
  return files === null ? null : { ...files, focus: "center" };
}

/** "מ־1935": the year of the oldest ticket's day; empty with none. */
function since(rows: readonly TicketRow[]): string {
  const days = rows.flatMap((row) => (row.played_on === null ? [] : [row.played_on]));
  const oldest = days.sort()[0];
  return oldest === undefined ? "" : `, מ־${oldest.slice(0, 4)} ועד היום`;
}

/** "1,488 כרטיסי משחק ו־30 מנויים": only what the branch has. */
function counted(tickets: number, cards: number): string {
  const first = tickets === 1 ? "כרטיס משחק אחד" : `${formatNumber(tickets)} כרטיסי משחק`;
  if (cards === 0) return first;
  return cards === 1 ? `${first} ומנוי אחד` : `${first} ו־${formatNumber(cards)} מנויים`;
}

/** `rows`: every branch's; `sport`: the chosen one, whose numbers and button the slide says. */
export function bannerSlides(rows: readonly TicketRow[], sport: Sport): BannerSlide[] {
  const branch = rows.filter((row) => row.sport === sport);
  const tickets = branch.filter((row) => row.kind === "ticket");
  const season = newestFullSeason(branch);
  return [
    {
      key: "all",
      title: "הכרטיס נשאר בכיס",
      text: `${counted(tickets.length, branch.length - tickets.length)} ב${SPORT_LABEL[sport]}${since(tickets)}.`,
      button: season === null ? "לכל הכרטיסים" : `לכרטיסי עונת ${season}`,
      href: paths.tickets({
        sport,
        ...(season === null ? { kind: "ticket" } : { season: seasonValue(season) }),
      }),
      photo: collage(),
      credit: null,
    },
  ];
}
