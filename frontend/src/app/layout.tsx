import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { HashEntries } from "@/components/shell/hash-entries";
import { PageWait } from "@/components/shell/page-wait";
import { SiteHeader } from "@/components/shell/site-header";
import { ApiError, getMenu } from "@/lib/api/client";
import { NOT_FOUND_HEADER, STATE_HEADER, UNAVAILABLE_HEADER } from "@/lib/api/gate";
import { currentRequestId } from "@/lib/api/request-id";
import { cleanPath, log } from "@/lib/log";
import { buildMenu, type LatestSeasons } from "@/lib/nav";
import { siteFont } from "./font";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "מכביפדיה", template: "%s | מכביפדיה" },
};

const NO_SEASONS: LatestSeasons = { football: [], basketball: [], volleyball: [] };

/** One small answer of the API, kept in memory. The shell does not fail when it cannot be had,
 * unless `strict`: the API is not good, so the menu is a kept answer or nothing, and nothing
 * means this server cannot draw the page (the gate answers 503). */
async function loadLatestSeasons(strict: boolean): Promise<LatestSeasons> {
  try {
    const menu = await getMenu();
    const latest: { -readonly [S in keyof LatestSeasons]: LatestSeasons[S] } = { ...NO_SEASONS };
    for (const entry of menu.sports) latest[entry.sport] = entry.seasons;
    return latest;
  } catch (error) {
    if (strict || !(error instanceof ApiError)) throw error;
    // The API path and the start of its body say what went wrong (T62); never the query.
    log(
      "warning",
      "menu_failed",
      `menu failed: ${error.message} ${cleanPath(error.url)} ${error.bodyStart.slice(0, 200)}`,
      { request_id: await currentRequestId() },
    );
    return NO_SEASONS;
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // `headers()` first, and outside any try: it makes every page render per request (D68).
  // Otherwise `next build` prerenders the pages, the API call fails, and the menu without
  // seasons is baked in.
  // The 503 page (proxy.ts) must not call the API: with a hung API the menu would add a second
  // timeout. Its menu has no seasons, as when the menu fails.
  const seen = await headers();
  const unavailable = seen.has(UNAVAILABLE_HEADER);
  // The 404 page needs no kept answer, so for it a missing menu is no failure.
  const needsKept =
    ["down", "contract"].includes(seen.get(STATE_HEADER) ?? "") && !seen.has(NOT_FOUND_HEADER);
  const menu = buildMenu(unavailable ? NO_SEASONS : await loadLatestSeasons(needsKept));
  return (
    <html lang="he" dir="rtl" className={siteFont.variable}>
      <body>
        <a className="skip-link" href="#main-content">
          דילוג לתוכן
        </a>
        <HashEntries />
        <PageWait />
        <SiteHeader menu={menu} />
        <main id="main-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </body>
    </html>
  );
}
