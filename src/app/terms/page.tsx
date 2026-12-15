import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@/components/Analytics";
import { FitLine } from "@/components/landing/Section";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = { title: "Mailroom · Terms", ...pageMetadata("/terms") };

export default function Terms() {
  return (
    <div className="column app-page">
      <div className="max-w-[72ch] space-y-10">
        <FitLine as="h1" text="Terms" min={40} max={88} />
        <div className="space-y-5 text-[17px] leading-relaxed">
          <p>Mailroom is a personal project by Kevin Liu, offered as is, without warranty. It changes labels in your Gmail on your instruction and on the schedule you enable. You are responsible for the policy you configure.</p>
          <p>Mailroom records every change it makes, and you can undo each one from the dashboard. Trash follows Gmail&apos;s 30-day recovery window. Mailroom cannot restore messages that Gmail has already purged.</p>
          <p>You may stop using Mailroom at any time by disconnecting, which deletes your data as the <Link className="underline" href="/privacy">privacy page</Link> describes.</p>
          <p>Google&apos;s OAuth policies and the free tiers of the services Mailroom runs on limit how much it can be used. Mailroom may pause access when it reaches those limits.</p>
        </div>
        <Link href="/" className="btn">Back</Link>
      </div>
      <Analytics />
    </div>
  );
}
