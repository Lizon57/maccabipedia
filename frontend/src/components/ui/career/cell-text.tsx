import type { Cell } from "@/lib/career/columns";

/** A number as the page shows it: read left to right inside the right-to-left page, with the star
 * of a sum over the known games only after it (so, to its end side, as the design draws it). */
export function CellText({ cell }: { cell: Cell }) {
  return (
    <>
      <bdi dir="ltr">{cell.text}</bdi>
      {cell.star === true ? "*" : null}
    </>
  );
}
