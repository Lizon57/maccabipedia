import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { HashEntries } from "@/components/shell/hash-entries";
import { PageWait } from "@/components/shell/page-wait";
import { SiteHeader } from "@/components/shell/site-header";
import { buildMenu } from "@/lib/nav";
import { siteFont } from "./font";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "מכביפדיה", template: "%s | מכביפדיה" },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // It makes every page render per request (D68); without it `next build` prerenders the pages, and
  // their API calls fail.
  await headers();
  return (
    <html lang="he" dir="rtl" className={siteFont.variable}>
      <body>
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
