import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <h1>הדף לא נמצא</h1>
      <p>
        <Link href="/">חזרה לדף הבית</Link>
      </p>
    </main>
  );
}
