import Link from "next/link";
import { copy } from "../lib/es-MX";
export default function NotFound() {
  return (
    <main className="content page-motion">
      <section className="panel">
        <h1>{copy.notFound}</h1>
        <Link href="/">{copy.home}</Link>
      </section>
    </main>
  );
}
