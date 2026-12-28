"use client";

import { UNAVAILABLE_TITLE, Unavailable } from "@/components/ui/waiting/unavailable";
import { siteFont } from "./font";
import "./globals.css";

/** The last resort: the root layout itself threw, so this brings its own `<html>`. No shell. */
export default function GlobalError() {
  return (
    <html lang="he" dir="rtl" className={siteFont.variable}>
      <head>
        <title>{`${UNAVAILABLE_TITLE} | מכביפדיה`}</title>
      </head>
      <body>
        <Unavailable />
      </body>
    </html>
  );
}
