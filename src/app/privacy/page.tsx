import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@/components/Analytics";
import { FitLine } from "@/components/landing/Section";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = { title: "Mailroom · Privacy", ...pageMetadata("/privacy") };

export default function Privacy() {
  return (
    <div className="column app-page">
      <div className="max-w-[72ch] space-y-10">
        <FitLine as="h1" text="Privacy" min={40} max={88} />
        <div className="space-y-5 text-[17px] leading-relaxed">
          <p><strong>What Mailroom reads.</strong> Mailroom reads message metadata only: the sender, subject, date, Gmail&apos;s short preview snippet, labels and bulk-mail headers. It never fetches, stores or sends message bodies.</p>
          <p><strong>What Mailroom stores.</strong> Mailroom stores your Google account id and email, an encrypted refresh token, an encrypted TypeSafe key if you add one, and your policy settings. It also stores run receipts that record which labels changed on which message ids, the ids of messages you restored from Trash or moved back to the inbox, sender statistics, mailbox snapshots that count mail by label, tab and day, your saved searches and cached AI judgments about individual messages. The data lives in a Postgres database that Neon hosts in the United States.</p>
          <p><strong>What leaves Google.</strong> For triage and search, Mailroom sends the metadata above to TypeSafe at typesafe.ai, which returns typed probabilities and does not train on requests. Mailroom sends your mail data to no other third party.</p>
          <p><strong>What Mailroom does to your mailbox.</strong> It adds and removes labels, archives, marks read and moves messages to Gmail&apos;s Trash, where Gmail keeps them for 30 days. It never sends mail, never unsubscribes on your behalf and never deletes anything permanently.</p>
          <p><strong>Deleting your data.</strong> Disconnecting from the dashboard revokes the Google token and deletes every row Mailroom holds about you. Labels already in your Gmail stay yours.</p>
          <p><strong>Analytics.</strong> The home page, this privacy page and the terms use Google Analytics 4 when you are not signed in. It measures visits by page, device and approximate location, so we can see what people use. It never runs in the signed-in app and never sees your mail, your searches or your email address. Mailroom shows no ads and does no ad personalization. Consent Mode measures visitors in the EEA, the UK and Switzerland without analytics cookies. To opt out, use <a className="underline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noreferrer">tools.google.com/dlpage/gaoptout</a>.</p>
          <p><strong>Google API Services.</strong> Mailroom&apos;s use of information received from Google APIs adheres to the <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
          <p><strong>Contact.</strong> Write to Kevin Liu at k.bowen.liu@gmail.com.</p>
        </div>
        <Link href="/" className="btn">Back</Link>
      </div>
      <Analytics />
    </div>
  );
}
