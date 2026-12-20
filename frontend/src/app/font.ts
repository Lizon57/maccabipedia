import { Assistant } from "next/font/google";

// The site font (D73): Assistant, served from our origin by next/font, as `--font-site`.
export const siteFont = Assistant({
  subsets: ["hebrew", "latin"],
  display: "swap",
  variable: "--font-site",
});
