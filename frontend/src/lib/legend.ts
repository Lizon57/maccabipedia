import type { ICON_LABEL } from "./labels";

/** The profile icons, by the name the legend gives them. */
export type IconKind = keyof typeof ICON_LABEL;

/** The icons in the order every list shows them. */
export const ICON_ORDER: readonly IconKind[] = ["captain", "home", "naturalized", "foreign"];

/** One line of a legend (the squad's, the player page's): an icon, the yellow top-scorer mark or
 * the trophy, with its words. */
export type LegendItem = {
  key: string;
  kind: "icon" | "top-scorer" | "trophy";
  icon?: IconKind;
  label: string;
};
