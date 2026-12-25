/** One step of a hero's breadcrumb. */
export type CrumbItem = {
  key: string;
  label: string;
  /** null: the page is not built yet (muted text with a screen-reader "(בקרוב)"). */
  href: string | null;
  /** Hidden below 48rem (the accent line already says it). */
  phoneHidden?: boolean;
  /** Plain text, never a link and never "(בקרוב)": a step that is a group, not a page. */
  plain?: boolean;
};
