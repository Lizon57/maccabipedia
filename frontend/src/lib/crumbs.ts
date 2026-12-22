/** One step of a hero's breadcrumb. */
export type CrumbItem = {
  key: string;
  label: string;
  /** null: the page is not built yet (muted text with a screen-reader "(בקרוב)"). */
  href: string | null;
  /** Hidden below 48rem (the accent line already says it). */
  phoneHidden?: boolean;
};
