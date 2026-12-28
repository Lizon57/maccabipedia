import type { Metadata } from "next";
import { PageColumn } from "@/components/ui/page-column";
import { SiteLink } from "@/components/ui/site-link";

export const metadata: Metadata = { title: "הדף לא נמצא" };

export default function NotFound() {
  return (
    <PageColumn clearDisc>
      <h1>הדף לא נמצא</h1>
      <p>
        <SiteLink href="/">חזרה לדף הבית</SiteLink>
      </p>
    </PageColumn>
  );
}
