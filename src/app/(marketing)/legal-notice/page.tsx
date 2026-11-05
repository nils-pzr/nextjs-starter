import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Legal Notice", description: "Legal Notice for Next.js SaaS Starter." };

export default function Page() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-6 py-16 leading-relaxed">
      <nav className="flex flex-wrap gap-4 text-sm" aria-label="Legal navigation">
        <Link className="underline" href="/">Home</Link>
        <Link className="underline" href="/legal-notice">Legal Notice</Link>
        <Link className="underline" href="/privacy">Privacy Policy</Link>
      </nav>
      <h1 className="text-3xl font-bold">Legal Notice</h1>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Information pursuant to § 5 DDG</h2>
        <address className="whitespace-pre-line not-italic">{"Nils Plützer\nc/o IP-Management #12828\nLudwig-Erhard-Str. 18\n20459 Hamburg\nGermany"}</address>
        <p>Email: <a className="underline" href="mailto:contact@nils-pzr.eu">contact@nils-pzr.eu</a></p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Responsible for content</h2>
        <p>Nils Plützer, at the address above.</p>
      </section>
    </article>
  );
}
