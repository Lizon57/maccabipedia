/** The site's own address (`SITE_URL`: `https://…`), read when the server runs; null when it is not set
 * or no web address. Only a shared link's picture needs it (T110): everything else is asked for by path. */
export function siteUrl(): URL | null {
  const text = process.env.SITE_URL?.trim() ?? "";
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  // `www.site.test:443` parses too, its host as the protocol, and then no path can be added to it.
  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
}
