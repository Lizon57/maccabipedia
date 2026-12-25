import type { Metadata } from "next";
import Link from "next/link";
import { PageColumn } from "@/components/ui/page-column";

export const metadata: Metadata = { title: "הדף לא נמצא" };

export default function NotFound() {
  return (
    <PageColumn clearDisc>
      <h1>הדף לא נמצא</h1>
      <p>
        <Link href="/">חזרה לדף הבית</Link>
      </p>
    </PageColumn>
  );
}
