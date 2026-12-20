import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/shell/site-header";
import { buildMenu } from "@/lib/nav";
import { siteFont } from "./font";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "מכביפדיה", template: "%s | מכביפדיה" },
};

const menu = buildMenu();

export default function RootLayout({ children }: { children: ReactNode }) {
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
