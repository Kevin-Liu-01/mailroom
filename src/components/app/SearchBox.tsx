"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { BarChart3, CalendarClock, GitBranch, Hash, Hourglass, KeyRound, Landmark, MailOpen, Newspaper, Paperclip, Receipt, Reply, RotateCcw, ScanSearch, Search, Tag, UserSearch } from "lucide-react";

export type Preset = { label: string; q: string; icon: LucideIcon; hint: string };
export const PRESET_GROUPS: { name: string; items: Preset[] }[] = [
  {
    name: "Owed",
    items: [
      { label: "Needs my reply", q: "Mail from real people that still needs my reply", icon: Reply, hint: "Conversations where the other person spoke last" },
      { label: "Waiting on them", q: "People who haven't replied to my last message", icon: Hourglass, hint: "Conversations where you spoke last and nothing came back" },
      { label: "Recruiters I never answered", q: "Recruiters I never answered", icon: UserSearch, hint: "Recruiting threads with no message from you" },
      { label: "Due soon", q: "Things that are due or expiring this week", icon: CalendarClock, hint: "Deadlines, RSVPs, and expiring offers, ranked by urgency" },
    ],
  },
  {
    name: "Money",
    items: [
      { label: "Receipts this month", q: "Receipts from the last 30 days", icon: Receipt, hint: "Orders, rides, deliveries, and their confirmations" },
      { label: "Statements and bills", q: "Bank statements and bills from the last 3 months", icon: Landmark, hint: "Banking & Finance over the last quarter" },
      { label: "Refunds and returns", q: "Refunds and returns from the last 90 days", icon: RotateCcw, hint: "Money coming back to you" },
    ],
  },
  {
    name: "Mailbox",
    items: [
      { label: "Unread from people this week", q: "Unread mail from real people this week", icon: MailOpen, hint: "Mail that people wrote, without campaigns or notifications" },
      { label: "Security codes today", q: "Verification codes and sign-in alerts from today", icon: KeyRound, hint: "Accounts & Security mail from the last day" },
      { label: "Big attachments", q: "Large attachments older than 6 months", icon: Paperclip, hint: "Over 5 MB and at least six months old" },
      { label: "How many unread this week", q: "How many unread messages this week", icon: Hash, hint: "A count with the top senders and labels" },
      { label: "Who emails me most", q: "Who emailed me the most this month", icon: BarChart3, hint: "Senders ranked by volume over 30 days" },
    ],
  },
  {
    name: "Clean up",
    items: [
      { label: "Newsletters I never open", q: "Newsletters I never open", icon: Newspaper, hint: "Unread newsletters, nothing happens until you act" },
      { label: "Old promotions", q: "Promotions older than 30 days", icon: Tag, hint: "Marketing & Deals more than a month old" },
      { label: "Old dev notices", q: "Dev notifications older than 90 days", icon: GitBranch, hint: "CI, deploy, and repository mail from last quarter" },
    ],
  },
];
/** Flat list, for anything that still wants the old shape. */
export const PRESETS = PRESET_GROUPS.flatMap((g) => g.items);

export function SearchBox({ initial = "", autoFocus = false, compact = false }: { initial?: string; autoFocus?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  function go(text: string) {
    const t = text.trim();
    if (!t) return;
    router.push(`/app/search?q=${encodeURIComponent(t)}`);
  }
  return (
    <div className="space-y-4">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(q); }}>
        <label className="relative min-w-0 flex-1">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input className={`input pl-11 ${compact ? "" : "h-12 text-[16px]"}`} aria-label="Search your mail" placeholder="Receipts from Uber last month · Who hasn't replied to me · Unread from real people" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} />
        </label>
        <button className={`btn-primary ${compact ? "" : "btn-lg"}`} type="submit"><ScanSearch size={compact ? 16 : 18} aria-hidden="true" />Search</button>
      </form>
      {!compact ? (
        // One swipeable row on a phone, so the presets never push the page down; a wrapped cloud from sm up.
        <div className="-mx-[var(--gutter)] flex gap-1.5 overflow-x-auto px-[var(--gutter)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {PRESETS.map(({ q: preset, label, icon: Icon, hint }) => (
            <button key={preset} type="button" className="toggle shrink-0" title={hint} onClick={() => go(preset)}><Icon size={14} aria-hidden="true" />{label}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
