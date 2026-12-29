import Link from "next/link";

export default function NotFound() {
  return (
    <main className="denim flex min-h-screen flex-col items-center justify-center gap-5 p-6 text-center text-paper">
      <h1 className="font-display text-5xl">This page is not here</h1>
      <Link href="/" className="btn-gold">Go to the start</Link>
    </main>
  );
}
