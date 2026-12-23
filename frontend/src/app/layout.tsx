import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/shell/site-header";
import { UNAVAILABLE_HEADER } from "@/lib/api/gate";
import type { SeasonRef, Sport } from "@/lib/api/types";
import { buildMenu, type LatestSeasons } from "@/lib/nav";
import { SPORTS } from "@/lib/params";
import { latestSeasons, loadSeasonList } from "@/lib/season/list";
import { siteFont } from "./font";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "מכביפדיה", template: "%s | מכביפדיה" },
};

const NO_SEASONS: LatestSeasons = { football: [], basketball: [], volleyball: [] };

async function loadLatestSeasons(): Promise<LatestSeasons> {
  const latest: Record<Sport, SeasonRef[]> = { football: [], basketball: [], volleyball: [] };
  await Promise.all(
    SPORTS.map(async (sport) => {
      const list = await loadSeasonList(sport);
      latest[sport] = list ? latestSeasons(list) : [];
    }),
  );
  return latest;
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // First, and outside any try: it makes every page render per request (D68). Otherwise
  // `next build` prerenders the pages, the API call fails, and the menu without seasons is
  // baked in.
  await connection();
  // The 503 page (proxy.ts) must not call the API: with a hung API the three season lists
  // would add a second timeout. Its menu has no seasons, as when the lists fail.
  const unavailable = (await headers()).has(UNAVAILABLE_HEADER);
  const menu = buildMenu(unavailable ? NO_SEASONS : await loadLatestSeasons());
  return (
    <html lang="he" dir="rtl" className={siteFont.variable}>
      <body>
        <a className="skip-link" href="#main-content">
          דילוג לתוכן
        </a>
        <SiteHeader menu={menu} />
        <main id="main-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </body>
    </html>
  );
}
