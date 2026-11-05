import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy", description: "Privacy Policy for Next.js SaaS Starter." };

// Deployment review: confirm log and backup retention and the transfer safeguards
// for enabled optional integrations before publishing.
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-6 py-16 leading-relaxed">
      <nav className="flex flex-wrap gap-4 text-sm" aria-label="Legal navigation">
        <Link className="underline" href="/">Home</Link>
        <Link className="underline" href="/legal-notice">Legal Notice</Link>
        <Link className="underline" href="/privacy">Privacy Policy</Link>
      </nav>
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Data Controller</h2>
        <p>The controller responsible for processing personal data on this website in accordance with the General Data Protection Regulation (GDPR) is:</p>
        <address className="whitespace-pre-line not-italic">{"Nils Plützer\nc/o IP-Management #12828\nLudwig-Erhard-Str. 18\n20459 Hamburg\nGermany"}</address>
        <p>Email: <a className="underline" href="mailto:contact@nils-pzr.eu">contact@nils-pzr.eu</a></p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Accounts and service data</h2>
        <p>{"We process your name, email address, authentication and session data, profile settings and subscription information to provide the account and features you request (Article 6(1)(b) GDPR). Account details are required for account-based features."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Authentication and email</h2>
        <p>{"Better Auth manages authentication. If available and chosen by you, Google or GitHub sign-in supplies account identity information. Resend delivers account emails, including verification, sign-in links, password resets and account deletion confirmations, when email delivery is configured."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Subscriptions and payments</h2>
        <p>{"If you purchase a subscription, Stripe processes checkout and payment information. The application stores customer and subscription identifiers and status to manage access. Processing is necessary to perform the subscription contract (Article 6(1)(b) GDPR); statutory billing obligations are handled under Article 6(1)(c) GDPR."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Cookies, preferences and abuse prevention</h2>
        <p>{"Session cookies keep you signed in and local browser storage remembers your theme. Rate limiting uses request identifiers such as IP addresses to prevent abuse, using Upstash Redis when configured. Abuse prevention is based on Article 6(1)(f) GDPR and our legitimate interest in maintaining a secure service. The application does not include advertising or behavioural analytics tracking."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Contact</h2>
        <p>{"For privacy requests, contact contact@nils-pzr.eu. We process your contact details and message to respond to your inquiry (Article 6(1)(b) GDPR for service-related requests, otherwise Article 6(1)(f) GDPR based on our interest in responding to inquiries)."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Hosting</h2>
        <p>
          This website, its application server and database are hosted by Hetzner
          Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Germany. Hetzner
          processes hosting data on our behalf as a processor under Article 28
          GDPR. Hosting enables us to provide the requested service (Article
          6(1)(b) GDPR) and operate the website securely and reliably (Article
          6(1)(f) GDPR).
        </p>
        <p>
          Further information: <a className="underline" href="https://www.hetzner.com/legal/privacy-policy/">Hetzner privacy policy</a>.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Server access and security</h2>
        <p>{"Requests to this website involve technical data such as IP address, request time, requested resource and browser information. Our server at Hetzner processes this data to deliver and secure the service. Security processing is based on Article 6(1)(f) GDPR, with the legitimate interest of preventing abuse and maintaining availability."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Storage and deletion</h2>
        <p>{"Account data is kept while needed to provide your account. You can request deletion by email or use account deletion in settings. Data that must be retained for statutory obligations or the establishment, exercise or defence of legal claims is restricted to those purposes. Technical and support data is retained only as long as needed for its purpose."}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">External services and international transfers</h2>
        <p>
          Hosting at Hetzner does not cover the separate external services described
          above. Depending on the feature you use and the integrations enabled,
          these providers may process data outside the European Economic Area,
          including in the United States.
        </p>
        <p>
          For email delivery, Resend acts as a processor. Its data processing
          addendum includes EU Standard Contractual Clauses for transfers to
          countries without an applicable adequacy decision. Details and the
          contractual safeguards are available in the <a className="underline" href="https://resend.com/legal/dpa">Resend data processing addendum</a>.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your rights</h2>
        <p>{"Subject to the applicable legal conditions, you may request access, correction, erasure, restriction and data portability. You may object to processing based on legitimate interests and withdraw consent for future processing. You may lodge a complaint with a data protection supervisory authority, including the authority in your place of residence or work. Contact the controller using the email address above."}</p>
      </section>
    </article>
  );
}
