import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { HashEntries } from "@/components/shell/hash-entries";
import { PageWait } from "@/components/shell/page-wait";
import { SiteHeader } from "@/components/shell/site-header";
import { buildMenu } from "@/lib/nav";
import { siteUrl } from "@/lib/site-url";
import { siteFont } from "./font";
import "./globals.css";
import styles from "./layout.module.css";

const NAME = "מכביפדיה";

/** What a shared link shows over the page's title and line (T110). In `public/`, with the icon: as
 * Next's own files in `app/` they made every page 0.3 KB heavier. */
const SHARE_PICTURE = {
  url: "/maccabipedia-share.jpg",
  width: 1200,
  height: 630,
  alt: "היציע של מכבי תל אביב, ועליו הסמל והכיתוב: מכביפדיה, ההיסטוריה של מכבי תל אביב",
};

/** A page sets its title and its line (one with no line gets the site's), and Next copies them to the
 * shared link's tags. The picture's address must be a whole one, so the site's own is asked for. */
export function generateMetadata(): Metadata {
  return {
    title: { default: NAME, template: `%s | ${NAME}` },
    description:
      "ההיסטוריה של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: שחקנים, עונות, משחקים ותארים",
    metadataBase: siteUrl() ?? undefined,
    openGraph: { type: "website", siteName: NAME, locale: "he_IL", images: SHARE_PICTURE },
    // A phone's home screen: our name whichever page was added; it opens in the browser.
    applicationName: NAME,
    appleWebApp: { title: NAME, capable: false },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // It makes every page render per request (D68); without it `next build` prerenders the pages, and
  // their API calls fail.
  await headers();
  return (
    <html lang="he" dir="rtl" className={siteFont.variable}>
      <body>
        {/* The phone's home-screen icon. Not in the metadata: Next then drops the tab's `icon.svg`. */}
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <a className="skip-link" href="#main-content">
          דילוג לתוכן
        </a>
        <HashEntries />
        <PageWait />
        <SiteHeader menu={buildMenu()} />
        <main id="main-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </body>
    </html>
  );
}
