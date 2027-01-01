// The poster ground of a ticket, season card or poster (T183, T193): only their portals load it.
import { LatePhoto } from "@/components/ui/late-photo";
import { PhotoGround } from "./photo-ground";
import { Stripes } from "./stripes";

/** The small copy over the whole tile, asked for only near the screen; with none, stripes.
 * `focus`: the part of a cut picture to keep (`object-position`). */
export function TicketGround({ picture, focus }: { picture: string | null; focus?: string }) {
  if (picture === null) return <Stripes />;
  return (
    <PhotoGround>
      <LatePhoto src={picture} style={focus ? { objectPosition: focus } : undefined} />
    </PhotoGround>
  );
}
