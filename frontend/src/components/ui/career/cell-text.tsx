import { CountLink } from "@/components/ui/count-link";
import type { Cell } from "@/lib/career/columns";

/** A number as the page shows it: read left to right inside the right-to-left page, with the star
 * of a sum over the known games only after it (so, to its end side, as the design draws it). */
export function CellText({ cell, href = null }: { cell: Cell; href?: string | null }) {
  return (
    <>
      <bdi dir="ltr">
        <CountLink href={href} text={cell.text} />
      </bdi>
      {cell.star === true ? "*" : null}
    </>
  );
}
