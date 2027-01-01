// A ticket's or season card's poster ground (T183): only the pages that show tickets load it.
import { LatePhoto } from "@/components/ui/late-photo";
import { PhotoGround } from "./photo-ground";
import { Stripes } from "./stripes";

/** The small copy over the whole tile, asked for only near the screen; with none, stripes. */
export function TicketGround({ picture }: { picture: string | null }) {
  if (picture === null) return <Stripes />;
  return (
    <PhotoGround>
      <LatePhoto src={picture} />
    </PhotoGround>
  );
}
