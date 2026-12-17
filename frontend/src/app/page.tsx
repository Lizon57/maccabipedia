import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>מכביפדיה</h1>
      <p>
        <Link href="/sports/basketball/seasons/1976-77">כדורסל, עונת 1976/77</Link>
      </p>
    </main>
  );
}
