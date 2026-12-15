import type { Metadata } from "next";

/** The canonical origin search engines are told about: metadataBase, canonical links, robots.txt, the sitemap, the home page's JSON-LD, llms.txt. */
export const SITE_URL = "https://mailroom.kevinliu.studio";

/** The public pages: what the sitemap lists. Everything under /app and /api is signed in or machine-only. */
export const PUBLIC_PAGES = ["/", "/privacy", "/terms"] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];

/** The share card every page uses (public/og.png; docs/og.md). */
export const OPEN_GRAPH = {
  siteName: "Mailroom",
  title: "Mailroom",
  description: "Mailroom sorts your Gmail with rules you can read. Every run previews first and can be undone.",
  images: [{ url: "/og.png", width: 1200, height: 630, alt: "Your Gmail, now sorted. Letters ride a belt into the Jev sorter and drop into labeled buckets." }],
} satisfies Metadata["openGraph"];

/**
 * A public page's canonical link and og:url, resolved against SITE_URL (the root layout's metadataBase). Next replaces
 * a parent's openGraph whole, so the page carries the share card with its own url.
 */
export function pageMetadata(page: PublicPage): Metadata {
  return { alternates: { canonical: page }, openGraph: { ...OPEN_GRAPH, url: page } };
}

/** Kevin's portfolio. The footer credit links here, and the JSON-LD author is the Person every Kevin Liu site shares. */
export const AUTHOR_URL = "https://www.kevinliu.studio";
const AUTHOR_ID = `${AUTHOR_URL}/#kevin`;

/** The home page's structured data: the site, its author and its publisher, with the 180 px mark (src/app/apple-icon.png) as the logo. */
export function siteJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Mailroom", url: `${SITE_URL}/`, publisher: { "@id": `${SITE_URL}/#organization` }, author: { "@id": AUTHOR_ID }, creator: { "@id": AUTHOR_ID } },
      { "@type": "Person", "@id": AUTHOR_ID, name: "Kevin Liu", url: AUTHOR_URL, sameAs: ["https://github.com/Kevin-Liu-01", "https://x.com/kevskgs", "https://www.linkedin.com/in/kevin-liu-princeton"] },
      { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Mailroom", url: `${SITE_URL}/`, logo: `${SITE_URL}/apple-icon.png` },
    ],
  });
}

/** /llms.txt (llmstxt.org): what Mailroom is and its public pages, for language models. */
export function llmsTxt(): string {
  return `# Mailroom

> Mailroom sorts a Gmail mailbox with rules you can read and, for mail the rules cannot place, typed judgments from TypeSafe's Jev. Every run previews first, writes a receipt and can be undone.

- Sign-in is Google OAuth. Mailroom asks for the gmail.modify and gmail.settings.basic scopes.
- Mailroom reads message metadata only: sender, subject, date, Gmail's snippet, labels and bulk-mail headers. It never fetches message bodies.
- Rules become Gmail searches, label changes and Gmail filters. Jev judges only Primary-tab inbox mail the rules left alone, on the user's own TypeSafe key.
- Mailroom never sends mail, never unsubscribes and never deletes mail permanently. Disconnecting revokes the Google token and deletes the user's data.
- Google has not verified the app, so sign-in shows an unverified-app warning, and the project is limited to 100 users.
- The code is open source under the MIT license: https://github.com/Kevin-Liu-01/mailroom

## Pages

- [Home](${SITE_URL}/): what Mailroom does and what a run costs
- [Privacy](${SITE_URL}/privacy): what Mailroom reads, stores and sends, and how to delete it
- [Terms](${SITE_URL}/terms): the terms of use

[Kevin Liu](${AUTHOR_URL}) built Mailroom with TypeSafe Jev.
`;
}
