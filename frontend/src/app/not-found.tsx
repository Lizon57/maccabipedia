import Link from "next/link";
import { PageColumn } from "@/components/ui/page-column";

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
